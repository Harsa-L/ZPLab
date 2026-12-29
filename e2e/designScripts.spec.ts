import { readFile, writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const TEMPLATE = {
  schemaVersion: 6,
  label: { widthMm: 100, heightMm: 60, dpmm: 8 },
  pages: [{
    objects: [
      {
        id: 'name',
        type: 'text',
        x: 40,
        y: 40,
        rotation: 0,
        props: {
          content: '«name»',
          fontHeight: 24,
          fontWidth: 0,
          fontId: '0',
          rotation: 'N',
        },
        scripts: {
          version: 1,
          rules: [{
            id: 'remove-word',
            set: {
              'props.content': {
                replace: [{ var: 'object.props.content' }, 'REMOVE', ''],
              },
            },
          }],
        },
      },
      {
        id: 'optional',
        type: 'text',
        x: 40,
        y: 100,
        rotation: 0,
        props: {
          content: '«optional»',
          fontHeight: 24,
          fontWidth: 0,
          fontId: '0',
          rotation: 'N',
        },
        scripts: {
          version: 1,
          rules: [{
            id: 'hide-empty',
            when: { '===': [{ var: 'data.optional' }, ''] },
            set: { visible: false, includeInExport: false },
          }],
        },
      },
      {
        id: 'long',
        type: 'text',
        x: 40,
        y: 160,
        rotation: 0,
        props: {
          content: '«long»',
          fontHeight: 40,
          fontWidth: 0,
          fontId: '0',
          rotation: 'N',
          textMode: 'fb',
          blockWidth: 180,
          blockLines: 1,
        },
        scripts: {
          version: 1,
          rules: [{
            id: 'fit-long-text',
            set: {
              'props.content': {
                if: [
                  { '>': [{ len: [{ var: 'object.props.content' }] }, 20] },
                  { cat: [{ substr: [{ var: 'object.props.content' }, 0, 17] }, '...'] },
                  { var: 'object.props.content' },
                ],
              },
              'props.fontHeight': {
                if: [
                  { '>': [{ len: [{ var: 'object.props.content' }] }, 20] },
                  20,
                  40,
                ],
              },
            },
          }],
        },
      },
    ],
  }],
  variables: [
    { id: 'name-id', name: 'name', fnNumber: 1, defaultValue: '' },
    { id: 'optional-id', name: 'optional', fnNumber: 2, defaultValue: '' },
    { id: 'long-id', name: 'long', fnNumber: 3, defaultValue: '' },
  ],
};

const CSV = [
  'name,optional,long',
  'ACMEREMOVEWIDGET,Visible,SHORT',
  'KEEPWIDGET,,THISISANEXTREMELYLONGSTRINGTHATMUSTSHRINKANDTRUNCATE',
].join('\n');

test('a template applies sandboxed object scripts to dataset rows', async ({ page }, testInfo) => {
  const templatePath = testInfo.outputPath('design-script-template.json');
  const csvPath = testInfo.outputPath('design-script-data.csv');
  await writeFile(templatePath, JSON.stringify(TEMPLATE));
  await writeFile(csvPath, CSV);

  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: undefined,
      configurable: true,
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await page.getByRole('button', { name: 'Open design' }).click();
  await page.locator('input[type="file"][accept*=".json"]').setInputFiles(templatePath);

  await expect(page.getByRole('button', { name: 'File', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await page.getByRole('button', { name: 'Import CSV data' }).click();
  await page.locator('input[type="file"][accept*=".csv"]').setInputFiles(csvPath);

  const mapping = page.getByRole('dialog');
  await expect(mapping).toBeVisible();
  await mapping.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(mapping).toBeHidden();

  await page.getByRole('button', { name: 'File', exact: true }).click();
  const exportBatch = page.getByRole('button', { name: 'Export batch ZPL (2 labels)' });
  const downloadPromise = page.waitForEvent('download');
  await exportBatch.click();
  const download = await downloadPromise;
  const batchZpl = await readFile(await download.path(), 'utf8');

  const labels = batchZpl.split('^XA').slice(1);
  expect(labels).toHaveLength(2);
  expect(labels[0]).toContain('^FDACMEWIDGET^FS');
  expect(labels[0]).toContain('^FDVisible^FS');
  expect(labels[0]).toContain('^FDSHORT^FS');

  expect(labels[1]).toContain('^FDKEEPWIDGET^FS');
  expect(labels[1]).not.toContain('Visible');
  expect(labels[1]).toContain('^FDTHISISANEXTREMELY...^FS');
  expect(labels[1]).toContain('^A0N,20,0');
});
