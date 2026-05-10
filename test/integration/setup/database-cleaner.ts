import { DataSource } from 'typeorm';

export async function truncateAllTables(dataSource: DataSource): Promise<void> {
  const tableNames = dataSource.entityMetadatas
    .map((metadata) => metadata.tableName)
    .filter((tableName) => tableName !== 'migrations');

  if (tableNames.length === 0) {
    return;
  }

  await dataSource.query(
    `TRUNCATE TABLE ${tableNames
      .map((tableName) => `"${tableName}"`)
      .join(', ')} RESTART IDENTITY CASCADE;`,
  );
}
