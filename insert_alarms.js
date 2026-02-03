const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { withConnection } = require('./config/db');

const NEW_ITEMS = [
    { name: 'disinfection_ct', description: '소독능', ad_type: 2 },
    { name: 'food_poison_index', description: '식중독', ad_type: 2 },
    { name: 'daily_saved_carbon_amount', description: '탄소배출량', ad_type: 2 },
    { name: 'daily_cold_water_amount', description: '출수량(냉수)', ad_type: 2 },
    { name: 'daily_hot_water_amount', description: '출수량(온수)', ad_type: 2 },
    { name: 'daily_user_count', description: '음수기 사용자수', ad_type: 2 },
    { name: 'drain_tank_level_stts', description: '배수통 수위', ad_type: 1 },
];

async function main() {
    console.log("Starting Alarm Items Insert/Update...");
    try {
        await withConnection(async (conn) => {
            const swfIdx = 2; // confirmed from previous check
            const typeEvent = 2; // confirmed (Event type acts as user-configurable)

            for (const item of NEW_ITEMS) {
                // Check exist
                const [rows] = await conn.execute(
                    "SELECT * FROM rms_alarm_items WHERE d_type = ? AND name = ?",
                    [swfIdx, item.name]
                );
                if (rows.length > 0) {
                    console.log(`Item ${item.description} (${item.name}) exists.`);
                    // If type is not 2, update it to 2 so it shows in the popup
                    if (rows[0].type !== typeEvent) {
                        console.log(`  -> Updating type from ${rows[0].type} to ${typeEvent} (Event) to visible in popup.`);
                        await conn.execute("UPDATE rms_alarm_items SET type = ? WHERE d_type = ? AND name = ?", [typeEvent, swfIdx, item.name]);
                    } else {
                        console.log("  -> Type is already correct.");
                    }
                } else {
                    console.log(`Inserting ${item.description} (${item.name})...`);
                    await conn.execute(
                        "INSERT INTO rms_alarm_items (d_type, type, ad_type, name, description, `order`, activation) VALUES (?, ?, ?, ?, ?, 99, 1)",
                        [swfIdx, typeEvent, item.ad_type, item.name, item.description]
                    );
                }
            }
        });
    } catch (e) {
        console.error("Error:", e);
    }
    console.log("Done.");
    process.exit(0);
}

main();
