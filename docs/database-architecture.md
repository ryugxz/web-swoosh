# Database Architecture — v2 Redesign

## Principles

- Normalized PostgreSQL schema on Supabase
- UUID primary keys, `timestamptz` audit fields, PostgreSQL enums
- Foreign keys, check constraints, targeted indexes, RLS on all application tables
- **Players are completely independent from authentication** — no `profile_id`, no auth reference
- **Customers and admin users are separate tables** — both link 1:1 to `auth.users` but never share rows
- No `registrations` table

## ERD

```text
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              AUTHENTICATION                                     │
│                                                                                 │
│    ┌──────────────┐                                                             │
│    │  auth.users   │                                                             │
│    │  (Supabase)   │                                                             │
│    └──────┬───┬────┘                                                             │
│           │   │                                                                  │
│      1:1  │   │  1:1                                                             │
│           ▼   ▼                                                                  │
│    ┌──────────┐  ┌──────────────┐                                                │
│    │  users   │  │  customers   │                                                │
│    │ (admin/  │  │  (public     │                                                │
│    │  staff)  │  │   shoppers)  │                                                │
│    └────┬─────┘  └──┬──────┬───┘                                                │
│         │           │      │                                                     │
│         │           │      └──1:N──┐                                             │
│         │           │              ▼                                              │
│         │           │    ┌───────────────────┐                                    │
│         │           │    │ customer_addresses │                                   │
│         │           │    └───────────────────┘                                    │
│         │           │                                                            │
│         ▼           ▼                                                            │
│  ┌─────────────┐  ┌──────────┐                                                  │
│  │ audit_logs  │  │  orders  │──1:N──┐                                           │
│  └─────────────┘  └──────────┘       ▼                                           │
│                                ┌─────────────┐     ┌────────────────────┐        │
│                                │ order_items  │────▶│    products        │        │
│                                └──────┬───────┘     └──┬─────┬──────────┘        │
│                                       │                │     │                   │
│                                       ▼                │     │                   │
│                              ┌──────────────────┐      │     ▼                   │
│                              │ product_variants │◀─────┘  ┌──────────────────┐   │
│                              └──────────────────┘         │ product_categories│   │
│                                                           └──────────────────┘   │
│                                                    ┌──────────────────┐          │
│                                                    │  product_images  │          │
│                                                    └──────────────────┘          │
│                                                                                 │
│  ┌──────────────┐                                                               │
│  │ notifications │   (polymorphic → users / customers)                           │
│  └──────────────┘                                                               │
│                                                                                 │
│  ┌──────────┐     ┌──────────┐                                                  │
│  │ settings │     │ players  │──── NO AUTH LINK ────                             │
│  └──────────┘     └────┬─────┘                                                  │
│                        │                                                        │
│                   ┌────┴────────────────┐                                        │
│                   │  match_player_stats │                                        │
│                   └────┬────────────────┘                                        │
│                        │                                                        │
│                   ┌────┴────┐                                                   │
│                   │ matches │──────MVP──▶ players                                │
│                   └────┬────┘                                                   │
│                        │                                                        │
│              ┌─────────┴────────┐                                               │
│              │                  │                                                │
│              ▼                  ▼                                                │
│       ┌──────────┐      ┌───────────┐                                           │
│       │ leagues  │◀────▶│  teams    │                                            │
│       └──────────┘      └───────────┘                                           │
│              ▲                  ▲                                                │
│              └──── league_teams ┘  (junction)                                    │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

## Enum Types

| Enum | Values | Used By |
|------|--------|---------|
| `user_role` | `admin`, `staff` | `users` |
| `user_status` | `active`, `inactive`, `suspended` | `users` |
| `customer_status` | `active`, `inactive`, `suspended` | `customers` |
| `player_position` | `GK`, `LB`, `CB`, `RB`, `LWB`, `RWB`, `CDM`, `CM`, `CAM`, `LM`, `RM`, `LW`, `RW`, `CF`, `ST` | `players` |
| `dominant_foot` | `left`, `right`, `both` | `players` |
| `player_status` | `active`, `inactive`, `injured`, `loaned`, `retired` | `players` |
| `match_status` | `scheduled`, `live`, `completed`, `postponed`, `cancelled` | `matches` |
| `match_venue` | `home`, `away`, `neutral` | `matches` |
| `match_result` | `win`, `loss`, `draw` | `matches` |
| `product_status` | `active`, `draft`, `archived` | `products` |
| `order_status` | `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`, `refunded` | `orders` |
| `payment_status` | `unpaid`, `pending`, `paid`, `failed`, `refunded` | `orders` |
| `payment_method` | `bank_transfer`, `ewallet`, `cod` | `orders` |
| `notification_type` | `system`, `order`, `promotion`, `match` | `notifications` |
| `notification_priority` | `low`, `normal`, `high`, `urgent` | `notifications` |
| `team_type` | `club`, `opponent` | `teams` |

## Tables

| # | Table | Domain | Purpose |
|---|---|---|---|
| 1 | `users` | Auth | Admin/staff accounts. Linked 1:1 to `auth.users`. Manually created — no public signup. |
| 2 | `customers` | Auth | Public website customers. Linked 1:1 to `auth.users` via Auth trigger. Zero relationship to players. |
| 3 | `customer_addresses` | Commerce | Saved shipping addresses. Multiple per customer with default flag. |
| 4 | `players` | Club | Football roster members. No auth link whatsoever. Managed exclusively by admins. |
| 5 | `matches` | Competition | Match records from the club's perspective. Links to league (optional) and opponent team. |
| 6 | `match_player_stats` | Competition | Per-player per-match stats (24+ fields). One stat line per player per match. |
| 7 | `product_categories` | Commerce | Product categorization lookup table. |
| 8 | `products` | Commerce | Store catalog items with pricing, stock, status, and SEO slug. |
| 9 | `product_images` | Commerce | Multiple gallery images per product. |
| 10 | `product_variants` | Commerce | Size/color variants with per-variant stock and optional price override. |
| 11 | `orders` | Commerce | Purchase records with snapshotted shipping address and dual status tracking. |
| 12 | `order_items` | Commerce | Order line items with snapshotted product name and unit price. |
| 13 | `teams` | Competition | Club and opponent teams. Typed via `team_type` enum. |
| 14 | `leagues` | Competition | League/tournament definitions with season identifiers. |
| 15 | `league_teams` | Competition | Junction table: leagues ↔ teams (M:N). |
| 16 | `notifications` | Operations | Polymorphic notifications targeting users or customers. |
| 17 | `settings` | Operations | Key-value JSON configuration store. |
| 18 | `audit_logs` | Operations | Immutable admin action trail. Append-only. |

## Relationships

### Authentication Layer
| Relationship | Type | Description |
|---|---|---|
| `auth.users` → `users` | 1:1 | Each admin/staff has exactly one auth account. PK is shared. |
| `auth.users` → `customers` | 1:1 | Each customer has exactly one auth account. PK is shared. |

A given `auth.users` row maps to either `users` OR `customers`, never both. The Auth trigger checks `raw_user_meta_data->>'account_type'` to route to the correct table.

### Player Domain (Zero Auth)
| Relationship | Type | Description |
|---|---|---|
| `players` → `match_player_stats` | 1:N | One player has many stat lines across matches. |
| `matches` → `match_player_stats` | 1:N | One match has many player stat entries. |
| `matches` → `players` (via `mvp_player_id`) | N:1 | Optional MVP reference. |

### Competition Domain
| Relationship | Type | Description |
|---|---|---|
| `leagues` ↔ `teams` (via `league_teams`) | M:N | Many leagues contain many teams. |
| `matches` → `leagues` | N:1 | A match optionally belongs to a league. |
| `matches` → `teams` (via `opponent_team_id`) | N:1 | Each match references the opponent team. |

### Commerce Domain
| Relationship | Type | Description |
|---|---|---|
| `customers` → `orders` | 1:N | A customer can place many orders. |
| `customers` → `customer_addresses` | 1:N | Multiple saved addresses per customer. |
| `orders` → `order_items` | 1:N | An order contains multiple line items. |
| `order_items` → `products` | N:1 | Each line item references a product. |
| `order_items` → `product_variants` | N:1 | Optional variant reference. |
| `products` → `product_categories` | N:1 | Each product belongs to one category. |
| `products` → `product_images` | 1:N | Multiple gallery images per product. |
| `products` → `product_variants` | 1:N | Multiple size/color variants per product. |

### Operations
| Relationship | Type | Description |
|---|---|---|
| `notifications` → `users` OR `customers` | Polymorphic | `recipient_type` discriminates the target. |
| `audit_logs` → `users` | N:1 | Tracks which admin performed the action. |

## Indexes

### Identity & Auth
| Index | Table | Columns | Purpose |
|---|---|---|---|
| `users_email_idx` | `users` | `email` | Login lookup |
| `customers_username_idx` | `customers` | `username` | Profile URL / uniqueness |
| `customers_email_idx` | `customers` | `email` | Login lookup |
| `customer_addresses_customer_id_idx` | `customer_addresses` | `customer_id` | Address list fetch |

### Players & Matches
| Index | Table | Columns | Purpose |
|---|---|---|---|
| `players_status_active_idx` | `players` | `status, active` | Active roster filter |
| `players_position_idx` | `players` | `position` | Position-based queries |
| `matches_league_id_idx` | `matches` | `league_id` | League fixture listing |
| `matches_match_date_idx` | `matches` | `match_date DESC` | Timeline / recent matches |
| `matches_status_idx` | `matches` | `status` | Upcoming / live filter |
| `matches_opponent_team_id_idx` | `matches` | `opponent_team_id` | Head-to-head lookup |
| `match_player_stats_match_id_idx` | `match_player_stats` | `match_id` | Stats for a specific match |
| `match_player_stats_player_id_idx` | `match_player_stats` | `player_id` | Career stats for a player |

### Commerce
| Index | Table | Columns | Purpose |
|---|---|---|---|
| `products_category_id_idx` | `products` | `category_id` | Category filtering |
| `products_status_featured_idx` | `products` | `status, featured` | Storefront featured products |
| `product_variants_product_id_idx` | `product_variants` | `product_id` | Variant listing |
| `orders_customer_id_idx` | `orders` | `customer_id` | Order history |
| `orders_order_status_idx` | `orders` | `order_status, created_at DESC` | Admin order queue |
| `orders_payment_status_idx` | `orders` | `payment_status` | Payment reconciliation |
| `orders_created_at_idx` | `orders` | `created_at DESC` | Recent orders |
| `order_items_order_id_idx` | `order_items` | `order_id` | Line item fetch |
| `order_items_product_id_idx` | `order_items` | `product_id` | Product sales analysis |

### Leagues & Teams
| Index | Table | Columns | Purpose |
|---|---|---|---|
| `league_teams_league_id_idx` | `league_teams` | `league_id` | Teams in a league |
| `league_teams_team_id_idx` | `league_teams` | `team_id` | Leagues containing a team |

### Operations
| Index | Table | Columns | Purpose |
|---|---|---|---|
| `notifications_recipient_idx` | `notifications` | `recipient_id, recipient_type, read, created_at DESC` | Inbox query |
| `audit_logs_user_id_idx` | `audit_logs` | `user_id` | Admin activity trail |
| `audit_logs_entity_idx` | `audit_logs` | `entity_type, entity_id` | Entity history |
| `audit_logs_created_at_idx` | `audit_logs` | `created_at DESC` | Chronological audit |

## Storage Buckets

| Bucket | Access | Contents |
|---|---|---|
| `avatars` | Private | Customer avatars. Path: `<customer_id>/avatar.<ext>` |
| `players` | Private | Player photos/thumbnails. Path: `<player_id>/photo.<ext>` |
| `products` | Private | Product images. Path: `<product_id>/<filename>` |
| `teams` | Private | Team logos. Path: `<team_id>/logo.<ext>` |
| `leagues` | Private | League logos. Path: `<league_id>/logo.<ext>` |
| `misc` | Private | General uploads. |

All buckets are private. Public access is handled via signed URLs with configurable expiry.

## Triggers and Functions

- `set_updated_at()` — generic trigger function for auto-updating `updated_at` timestamps
- `handle_new_auth_user()` — Auth trigger that routes signup to `users` or `customers` based on `raw_user_meta_data->>'account_type'`
- `recalculate_order_total()` — recalculates order total after order item changes
- `handle_order_item_total()` — trigger that calls `recalculate_order_total` on order_items INSERT/UPDATE/DELETE
- `generate_slug()` — deterministic slug generation from text

## Views

- `active_players` — players with `status = 'active'` and `active = true`
- `top_scorers` — player goal aggregation leaderboard
- `top_assists` — player assist aggregation leaderboard
- `top_ratings` — player average rating leaderboard
- `league_standings` — computed W/D/L/GF/GA/GD/Points per team per league
- `recent_orders` — orders sorted by creation date with customer info

## Scalability Notes

- Partition `audit_logs` and `notifications` by `created_at` when volume exceeds ~10M rows
- Materialize `league_standings` and leaderboard views when match volume justifies it
- Add `tsvector` + GIN indexes for full-text search on products, players, and teams
- Use Supabase Realtime on `notifications`, `orders`, and `matches` for push updates
- Move order creation to Edge Functions to prevent client-side race conditions
