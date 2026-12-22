# Backend Architecture — v2 Redesign

## Project Structure

```text
src/
├── components/                   # Reusable UI components
│   ├── common/                   #   Buttons, Inputs, Modals, Table
│   ├── layout/                   #   Header, Footer, Sidebar, AdminShell
│   ├── players/                  #   PlayerCard, PlayerStatsTable
│   ├── matches/                  #   MatchCard, MatchTimeline
│   ├── store/                    #   ProductCard, CartDrawer
│   └── ui/                       #   Design-system primitives
│
├── config/                       # App config, feature flags
│   └── constants.js
│
├── context/                      # React context providers
│   ├── AuthContext.jsx
│   ├── CartContext.jsx
│   ├── NotificationContext.jsx
│   └── ThemeContext.jsx
│
├── hooks/                        # Custom React hooks
│   ├── useAuth.js
│   ├── useCart.js
│   ├── usePlayers.js
│   ├── useMatches.js
│   ├── useProducts.js
│   └── useOrders.js
│
├── layouts/                      # Page-level layout wrappers
│   ├── AdminLayout.jsx
│   ├── PublicLayout.jsx
│   └── AuthLayout.jsx
│
├── lib/                          # External library wrappers
│   └── supabase.js               #   Supabase client singleton
│
├── pages/                        # Route-level page components
│   ├── admin/
│   │   ├── DashboardPage.jsx
│   │   ├── PlayersPage.jsx
│   │   ├── PlayerFormPage.jsx
│   │   ├── MatchesPage.jsx
│   │   ├── MatchFormPage.jsx
│   │   ├── MatchStatsPage.jsx
│   │   ├── ProductsPage.jsx
│   │   ├── ProductFormPage.jsx
│   │   ├── OrdersPage.jsx
│   │   ├── OrderDetailPage.jsx
│   │   ├── LeaguesPage.jsx
│   │   ├── TeamsPage.jsx
│   │   ├── SettingsPage.jsx
│   │   └── components/           #   Admin-only sub-components
│   └── public/
│       ├── HomePage.jsx
│       ├── StorePage.jsx
│       ├── ProductDetailPage.jsx
│       ├── CartPage.jsx
│       ├── CheckoutPage.jsx
│       ├── ProfilePage.jsx
│       ├── OrderHistoryPage.jsx
│       ├── OrderDetailPage.jsx
│       ├── PlayerProfilePage.jsx
│       ├── LoginPage.jsx
│       ├── RegisterPage.jsx
│       ├── ForgotPasswordPage.jsx
│       ├── ResetPasswordPage.jsx
│       └── NotFoundPage.jsx
│
├── repositories/                 # Data-access layer (ONLY layer touching Supabase)
│   ├── base.repository.js
│   ├── auth.repository.js
│   ├── user.repository.js
│   ├── customer.repository.js
│   ├── player.repository.js
│   ├── match.repository.js
│   ├── matchPlayerStats.repository.js
│   ├── product.repository.js
│   ├── productCategory.repository.js
│   ├── order.repository.js
│   ├── orderItem.repository.js
│   ├── league.repository.js
│   ├── team.repository.js
│   ├── notification.repository.js
│   ├── settings.repository.js
│   ├── storage.repository.js
│   └── index.js
│
├── routes/                       # Route definitions and guards
│   ├── AppRouter.jsx
│   ├── routeConfig.js
│   ├── AdminRoute.jsx
│   ├── ProtectedRoute.jsx
│   └── PublicRoute.jsx
│
├── services/                     # Business logic layer
│   ├── auth.service.js
│   ├── user.service.js
│   ├── customer.service.js
│   ├── player.service.js
│   ├── match.service.js
│   ├── matchPlayerStats.service.js
│   ├── product.service.js
│   ├── order.service.js
│   ├── league.service.js
│   ├── team.service.js
│   ├── notification.service.js
│   ├── settings.service.js
│   ├── storage.service.js
│   └── index.js
│
├── styles/                       # Global styles
│   └── index.css
│
├── types/                        # JSDoc type definitions
│   ├── player.types.js
│   ├── match.types.js
│   └── order.types.js
│
├── utils/                        # Pure utility functions
│   ├── formatters.js
│   ├── validators.js
│   ├── dateHelpers.js
│   └── slugify.js
│
├── App.jsx
└── main.jsx
```

## Architecture

```text
React Components → Hooks / Context → Services → Repositories → Supabase
```

React components must not import `src/lib/supabase.js`. Repositories own the Supabase client boundary. Services coordinate domain use cases. Hooks/Context expose state to React.

## Access Rules

| Layer | Can Import | Cannot Import |
|---|---|---|
| `pages` / `components` | `hooks`, `context`, `utils`, `constants` | `services`, `repositories`, `lib/supabase` |
| `hooks` / `context` | `services`, `utils`, `constants` | `repositories`, `lib/supabase` |
| `services` | `repositories`, `utils`, `constants`, other `services` | `lib/supabase`, `hooks`, `context`, `components` |
| `repositories` | `lib/supabase`, `utils`, `constants` | `services`, `hooks`, `context`, `components` |

## Repository Layer

### Base Repository

```text
BaseRepository
├── constructor(tableName)         → Sets table name and client reference
├── findAll(filters, options)      → SELECT with optional filters, pagination, sorting
├── findById(id)                   → SELECT by primary key
├── findOne(filters)               → SELECT single row with filters
├── create(data)                   → INSERT and return created row
├── update(id, data)               → UPDATE by id and return updated row
├── delete(id)                     → DELETE by id
├── count(filters)                 → COUNT with optional filters
└── exists(filters)                → Boolean existence check
```

### Specialized Repositories

| Repository | Table(s) | Beyond Base CRUD |
|---|---|---|
| `auth.repository` | `auth.users` | `signUp`, `signIn`, `signOut`, `resetPassword`, `updatePassword`, `getSession`, `onAuthStateChange` |
| `user.repository` | `users` | `findByEmail`, `updateLastLogin` |
| `customer.repository` | `customers`, `customer_addresses` | `findByUsername`, `findByEmail`, `getAddresses`, `setDefaultAddress` |
| `player.repository` | `players` | `findByNumber`, `findActive`, `search`, `updatePhoto` |
| `match.repository` | `matches` | `findByLeague`, `findByDateRange`, `findUpcoming`, `findRecent`, `updateScore` |
| `matchPlayerStats.repository` | `match_player_stats` | `findByMatch`, `findByPlayer`, `getPlayerCareerStats`, `getTopScorers`, `getTopAssists` |
| `product.repository` | `products`, `product_images`, `product_variants` | `findByCategory`, `findBySlug`, `findFeatured`, `updateStock`, `getWithVariants` |
| `productCategory.repository` | `product_categories` | `findBySlug`, `findActive`, `reorder` |
| `order.repository` | `orders` | `findByCustomer`, `findByStatus`, `updateStatus`, `updatePaymentStatus` |
| `orderItem.repository` | `order_items` | `findByOrder`, `calculateSubtotal` |
| `league.repository` | `leagues` | `findBySeason`, `getStandings` |
| `team.repository` | `teams`, `league_teams` | `findByLeague`, `findOpponents`, `addToLeague`, `removeFromLeague` |
| `notification.repository` | `notifications` | `findByRecipient`, `markAsRead`, `markAllRead`, `getUnreadCount` |
| `settings.repository` | `settings` | `getByKey`, `upsertByKey`, `getGroup` |
| `storage.repository` | Supabase Storage | `upload`, `download`, `getSignedUrl`, `remove`, `list` |

## Service Layer

| Service | Responsibilities |
|---|---|
| `auth.service` | Customer registration, login, logout, password reset, session restoration, admin login with role verification |
| `user.service` | Admin profile management |
| `customer.service` | Customer profile, addresses, avatar upload |
| `player.service` | CRUD players, photo/thumbnail upload, position validation, search, career stat aggregation |
| `match.service` | CRUD matches, score-result validation, MVP setting, lifecycle management |
| `matchPlayerStats.service` | Per-player stat recording, validation, leaderboard computation |
| `product.service` | CRUD products/categories, variant and image management, stock validation, slug generation |
| `order.service` | Order creation (stock validation → price snapshot → items → stock decrement), status updates, refunds |
| `league.service` | CRUD leagues, team membership, standings computation |
| `team.service` | CRUD teams, league association |
| `notification.service` | Create/read/mark-read notifications, bulk operations |
| `settings.service` | App configuration management |
| `storage.service` | Bucket-aware uploads, signed URLs, file type validation, replacement |

## Naming Conventions

### Database

| Element | Convention | Example |
|---|---|---|
| Tables | `snake_case`, plural | `match_player_stats`, `order_items` |
| Columns | `snake_case` | `first_name`, `created_at` |
| Primary Keys | `id` (UUID) | `id uuid primary key` |
| Foreign Keys | `<singular_table>_id` | `customer_id`, `player_id` |
| Enums | `snake_case` | `player_position`, `order_status` |
| Indexes | `<table>_<columns>_idx` | `orders_customer_id_idx` |
| Constraints | `<table>_<description>` | `players_number_range` |
| Triggers | `set_<table>_updated_at` | `set_players_updated_at` |

### Frontend

| Element | Convention | Example |
|---|---|---|
| Components | `PascalCase.jsx` | `PlayerCard.jsx` |
| Repositories | `<entity>.repository.js` | `player.repository.js` |
| Services | `<entity>.service.js` | `player.service.js` |
| Hooks | `use<Entity>.js` | `usePlayers.js` |
| Context | `<Entity>Context.jsx` | `AuthContext.jsx` |
| Pages | `<Noun>Page.jsx` | `PlayersPage.jsx` |
| Functions | `camelCase` | `getPlayerById` |
| Constants | `UPPER_SNAKE_CASE` | `MAX_FILE_SIZE` |
| Env Variables | `VITE_UPPER_SNAKE_CASE` | `VITE_SUPABASE_URL` |
