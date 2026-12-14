import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import { clearWarehouseCache } from '@/lib/warehouseAdapter';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    if (!file) return NextResponse.json({ success: false, error: 'No file uploaded' }, { status: 400 });

    const text = (await file.text()).replace(/^\uFEFF/, '');
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h: string) => h.trim(),
    });

    const records = parsed.data;
    if (!records.length) return NextResponse.json({ success: false, error: 'Empty or invalid CSV' }, { status: 400 });

    const seedPath = path.join(process.cwd(), 'lib', 'seedData.json');
    const backup = path.join(process.cwd(), 'lib', 'seedData.superstore.json');
    if (!fs.existsSync(backup) && fs.existsSync(seedPath)) fs.copyFileSync(seedPath, backup);

    fs.writeFileSync(seedPath, JSON.stringify(records), 'utf8');
    clearWarehouseCache();

    return NextResponse.json({ success: true, count: records.length });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}