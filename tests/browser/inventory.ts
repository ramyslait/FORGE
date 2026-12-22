import type {Page} from '@playwright/test';
import {seed} from '../inventory-fixture';
export async function uploadInventory(page:Page){
 await page.getByLabel('Import private inventory').setInputFiles({
  name:'fixture-inventory.json',mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify({format:'FORGE-inventory',version:1,...seed}))
 });
}
