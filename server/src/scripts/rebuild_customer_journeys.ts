import * as dotenv from 'dotenv';
dotenv.config();
import { journeysService } from '../modules/journeys/journeys.service';

async function main() {
  const result = await journeysService.rebuildJourneys();
  console.log('Customer Journeys Rebuild Result:', result);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
