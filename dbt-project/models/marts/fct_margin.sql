-- Transformed layer: the single source of truth for "margin".
select
    order_id,
    region,
    category,
    segment,
    revenue,
    cost,
    revenue - cost                       as margin,
    round((revenue - cost) / revenue, 4) as margin_pct
from {{ ref('stg_orders') }}
