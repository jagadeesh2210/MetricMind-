-- Raw layer: light cleanup only. Source: Sample Superstore (seeds/superstore.csv).
-- revenue = Sales; cost = Sales - Profit (so margin = Profit).
select
    row_number() over ()           as order_id,
    trim(region)                   as region,
    trim(category)                 as category,
    trim(segment)                  as segment,
    cast(sales as float)           as revenue,
    cast(sales as float) - cast(profit as float) as cost
from {{ ref('superstore') }}
