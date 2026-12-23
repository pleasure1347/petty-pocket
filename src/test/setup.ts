// First, because the database library looks for IndexedDB as soon as it's loaded.
import 'fake-indexeddb/auto';
import { configure } from '@testing-library/react';

configure({
  // Screen tests render whole pages; on a busy computer that takes longer than the default 1 second.
  asyncUtilTimeout: 4000,
  // The first line says what wasn't found. The full page printed after it is hundreds of lines.
  getElementError: (message) => Object.assign(new Error((message ?? '').split('\n\nIgnored nodes')[0]!.slice(0, 1500)), { name: 'TestingLibraryElementError' }),
});
