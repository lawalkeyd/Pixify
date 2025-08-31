# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Pixify is a Shopify app built with Remix that enables AI-powered image generation and management for products. The app allows merchants to generate custom product images using AI prompts and attach them to their Shopify products.

## Development Commands

### Core Commands
```bash
# Start development server (includes Shopify CLI tunnel)
npm run dev

# Build the application
npm run build

# Run linting
npm run lint

# Start production server
npm start

# Database setup (runs Prisma generate + migrate)
npm run setup
```

### Shopify-specific Commands
```bash
# Deploy app to Shopify
npm run deploy

# Generate Shopify app resources
npm run generate

# Link app configuration
npm run config:link

# Use specific app configuration
npm run config:use

# Manage environment variables
npm run env
```

### Database Commands
```bash
# Run Prisma CLI commands
npm run prisma

# Generate Prisma client
npx prisma generate

# Deploy database migrations
npx prisma migrate deploy

# Create new migration
npx prisma migrate dev --name <migration_name>

# Open Prisma Studio
npx prisma studio
```

## Architecture

### Tech Stack
- **Framework**: Remix with Vite
- **UI**: Shopify Polaris v12
- **Database**: SQLite with Prisma ORM
- **Authentication**: Shopify App Bridge + OAuth
- **API Version**: Shopify Admin API 2025-07

### Project Structure

```
app/
├── components/         # React components
│   └── AiImageForm.jsx # Main AI image generation form
├── routes/            # Remix routes
│   ├── app.jsx       # App layout with navigation
│   ├── app._index.jsx # Home page
│   ├── app.products.jsx # Products listing
│   ├── app.images.jsx   # Image management
│   ├── api.attach-image.jsx # API endpoint for attaching images
│   ├── api.generate-images.jsx # API endpoint for AI generation (needs implementation)
│   └── webhooks.*.jsx   # Webhook handlers
├── shopify.server.js  # Shopify app configuration
├── db.server.js      # Prisma client instance
└── root.jsx          # Root app component
```

### Key Patterns

#### Authentication
All admin routes use `authenticate.admin(request)` from `shopify.server.js`. The `requireAdmin` helper function provides shop and accessToken:

```javascript
const { shop, accessToken } = await requireAdmin(request);
```

#### Database Models
- **Session**: Shopify session storage
- **GeneratedImage**: Tracks AI-generated images with fields for shop, productId, prompt, base64 data, and upload status

#### API Routes
- Routes prefixed with `api.` are REST endpoints (e.g., `/api.attach-image`)
- Use `json()` from `@remix-run/node` for responses
- Handle both GET (loader) and POST (action) methods

#### Shopify API Integration
- Uses REST API for image uploads: `https://{shop}/admin/api/2025-07/products/{productId}/images.json`
- GraphQL preferred for data queries via `admin.graphql()`

### Missing Implementation

The `/api.generate-images` route referenced in `AiImageForm.jsx` needs to be implemented. This endpoint should:
1. Accept prompt, base64Image, and productIds
2. Call an AI service to generate images
3. Store results in the GeneratedImage table
4. Return generated images for preview

### Environment Variables

Required environment variables (managed via Shopify CLI):
- `SHOPIFY_API_KEY`
- `SHOPIFY_API_SECRET`
- `SHOPIFY_APP_URL`
- `SCOPES` (comma-separated, currently: write_products,read_products)

### Development Notes

1. **Embedded App**: The app runs embedded in Shopify Admin by default. Navigation must use Remix's `<Link>` component or Polaris components, not plain `<a>` tags.

2. **Database Migrations**: Before first run, execute `npm run setup` to initialize the database.

3. **Webhook Registration**: Webhooks are configured in `shopify.app.toml` and automatically registered on deploy.

4. **Session Storage**: Uses Prisma-based session storage. Sessions are stored in SQLite locally but should use a production database for deployment.

5. **Development Tunnel**: The dev server automatically creates a Cloudflare tunnel for local development with Shopify.