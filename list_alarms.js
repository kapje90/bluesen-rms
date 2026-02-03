const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { withConnection } = require('./config/db');

async function main() {
    try {
        await withConnection(async (conn) => {
            console.log("Checking rms_alarm_items for SWF (d_type=2)...");
            const [rows] = await conn.execute(
                "SELECT name, description, type, d_type, activation FROM rms_alarm_items WHERE d_type = 2 ORDER BY type, name"
            );
            rows.forEach(r => console.log(JSON.stringify(r)));
        });
    } catch (e) {
        console.error(e);
    }
    process.exit(0);
}

main();
