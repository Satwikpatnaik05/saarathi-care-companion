const { db } = require('./db');

try {
  const columns = db.prepare('PRAGMA table_info(provider_documents)').all().map(c => c.name);
  console.log('Current columns in provider_documents:', columns);

  if (!columns.includes('file_name')) {
    db.prepare('ALTER TABLE provider_documents ADD COLUMN file_name TEXT').run();
    console.log('✓ Added file_name column');
  }
  if (!columns.includes('file_size')) {
    db.prepare('ALTER TABLE provider_documents ADD COLUMN file_size INTEGER DEFAULT 0').run();
    console.log('✓ Added file_size column');
  }
  if (!columns.includes('mime_type')) {
    db.prepare('ALTER TABLE provider_documents ADD COLUMN mime_type TEXT DEFAULT "application/pdf"').run();
    console.log('✓ Added mime_type column');
  }
  if (!columns.includes('updated_at')) {
    db.prepare('ALTER TABLE provider_documents ADD COLUMN updated_at TEXT').run();
    console.log('✓ Added updated_at column');
  }

  console.log('Migration completed successfully!');
} catch (err) {
  console.error('Migration error:', err.message);
  process.exit(1);
}

