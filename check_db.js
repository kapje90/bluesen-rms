const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { withConnection } = require('./config/db');

async function main() {
    console.log("Starting DB check...");
    try {
        await withConnection(async (conn) => {
            // 1. Get SWF idx
            const [types] = await conn.execute("SELECT * FROM rms_device_type WHERE name = 'SWF'");
            if (types.length === 0) {
                console.log("SWF Type Not Found");
            } else {
                console.log("SWF Type:", types[0]);
                const swfIdx = types[0].idx;

                // 2. Get existing alarm items for SWF
                const [items] = await conn.execute("SELECT * FROM rms_alarm_items WHERE d_type = ?", [swfIdx]);
                console.log(`Found ${items.length} existing items for SWF. (d_type=${swfIdx})`);
                if (items.length > 0) {
                    console.log("First item:", items[0]);
                    // Check if there are items similar to what we want to add to see pattern
                    const [similar] = await conn.execute("SELECT * FROM rms_alarm_items WHERE d_type = ? AND name LIKE '%cl_cleaning%' LIMIT 1", [swfIdx]);
                    if (similar.length > 0) console.log("Similar Item (cl_cleaning):", similar[0]);
                }

                // 3. Get Alarm Item Types
                const [alarmTypes] = await conn.execute("SELECT * FROM rms_alarm_item_type");
                console.log("Alarm Item Types:", alarmTypes);
            }
        });
    } catch (e) {
        console.error("Error:", e);
    }
    console.log("Done.");
    process.exit(0);
}

main();
