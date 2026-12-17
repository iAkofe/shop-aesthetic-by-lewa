# Hosted catalogue

The live Vercel deployment serves the storefront and a Neon Postgres-backed product API. Store management is available through the footer and uses a password stored as a salted scrypt hash in Neon. Sessions use a secure HTTP-only cookie. The database and signing secret are supplied through Vercel production environment variables.

The live API in `api/index.js` has no initial-setup route. The `setup.html` and `setup.js` files were used only for initial staging and are not included in the production deployment. Do not upload the scripts, tests, node_modules, or local secret files as public assets.

Run local security checks with `node --test tests/security.test.js` after installing dependencies. These tests mock the database; production catalogue connectivity was verified separately. Product images can be uploaded to the public Vercel Blob store or supplied as image URLs. Uploads support JPEG, PNG, and WebP files up to 3 MB. Checkout, payment, orders, customer accounts, password recovery, and automated backups are not yet implemented.

Push changes to `main` to deploy to the existing Vercel production project. Other branches receive preview deployments. The `.vercelignore` file keeps tests and maintenance files out of deployments; secrets remain in Vercel environment variables and must not be committed.

Product options support colour and/or size combinations, each with its own stock count, optional price, and up to 10 images. An option without a price uses the product's base price. Additional general product images appear in the swipeable gallery. The `options` JSON column on `products` was added without changing existing products.
