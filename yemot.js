// כל פעולה נשלחת לכל המזגנים שנבחרו יחד, וכל פקודה נשלחת פעמיים.
// device_index בוחר מזגנים לפי מספרם בחשבון, למשל device_index=2-3 (אפשר גם 2,3).
// בלי device_index פועלים כל המזגנים בחשבון.
const SEND_TIMES = 2;
const DELAY_BETWEEN_SENDS_MS = 1500;

const textResponse = (body) => new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default async function yemotHandler(request, env) {
    const url = new URL(request.url);
    const deviceIndex = url.searchParams.get('device_index');
    const acAction = url.searchParams.get('ac_action');
    const acVal = url.searchParams.get('ac_val');

    if (acAction === '*' || acVal === '*') {
        return textResponse("go_to_folder=/");
    }

    const apiKey = env.SENSIBO_API_KEY || url.searchParams.get('apiKey');

    if (!apiKey) {
        return textResponse("id_list_message=t-שגיאה חסר מפתח חיבור לסנסיבו&");
    }

    const getDevices = async () => {
        try {
            const res = await fetch(`https://home.sensibo.com/api/v2/users/me/pods?fields=id,room,acState,connectionStatus,measurements&apiKey=${apiKey}`);
            const data = await res.json();
            return data.result || [];
        } catch (e) {
            return [];
        }
    };

    const allDevices = await getDevices();

    if (allDevices.length === 0) {
        return textResponse("id_list_message=t-לא נמצאו מזגנים בחשבון זה&");
    }

    let devices = allDevices;
    if (deviceIndex) {
        const indexes = [...new Set(deviceIndex.split(/[^0-9]+/).filter(Boolean).map(Number))];
        devices = indexes.map((i) => allDevices[i - 1]).filter(Boolean);
        if (devices.length === 0) {
            return textResponse("id_list_message=t-מזגן לא קיים&");
        }
    }

    // מסירים תווים שמשבשים את ההקראה בימות המשיח (כולל מקף, שאסור בטקסט)
    const roomName = (device) => (device.room?.name || 'מזגן').replace(/[.=&,"'-]/g, ' ').replace(/\s+/g, ' ').trim();

    const translateMode = (mode) => {
        const modes = { 'cool': 'קירור', 'heat': 'חימום', 'fan': 'אוורור', 'dry': 'ייבוש', 'auto': 'אוטומט' };
        return modes[mode] || mode || 'ללא נתון';
    };

    const translateFan = (fan) => {
        const fans = { 'low': 'נמוך', 'medium': 'בינוני', 'high': 'גבוה', 'auto': 'אוטומט' };
        return fans[fan] || fan || 'ללא נתון';
    };

    const translateSwing = (swing) => {
        const swings = { 'stopped': 'עצורים', 'rangeFull': 'זזים', 'fixedTop': 'למעלה', 'fixedMiddleTop': 'אמצע למעלה', 'fixedMiddle': 'באמצע', 'fixedMiddleBottom': 'אמצע למטה', 'fixedBottom': 'למטה' };
        return swings[swing] || swing || 'ללא נתון';
    };

    const translateLight = (light) => {
        return light === 'on' ? 'דולקת' : 'כבויה';
    };

    // פונקציה שממירה מספרים עם עשרוני למילה "נקודה" כדי לא להפיל את ימות המשיח
    const formatSpeakableNumber = (num) => {
        if (num === undefined || num === null) return 'לא ידוע';
        return num.toString().replace(/\./g, ' נקודה ').replace(/-/g, 'מינוס ');
    };

    if (!acAction) {
        const statusParts = devices.map((device) => {
            const state = device.acState || {};
            const isConnected = device.connectionStatus && device.connectionStatus.isAlive;
            const connectionText = isConnected ? "מחובר לרשת" : "שים לב מנותק מהרשת";
            const acText = state.on
                ? `המזגן פועל על ${translateMode(state.mode)} ב ${formatSpeakableNumber(state.targetTemperature)} מעלות אוורור ${translateFan(state.fanLevel)} תריסים ${translateSwing(state.swing)} ותאורה ${translateLight(state.light)}`
                : `המזגן כעת כבוי`;
            return `ב${roomName(device)} המכשיר ${connectionText} ו${acText}`;
        });

        const prompt = `t-${statusParts.join(' ')} להדלקה הקש 1 לכיבוי הקש 2 לשינוי מעלות הקש 3 לשינוי מצב הקש 4 לשינוי אוורור הקש 5 לשליטה על התריסים הקש 6 לנורית המזגן הקש 7 לשמיעת נתוני טמפרטורה ולחות הקש 8 ליציאה הקש כוכבית`;
        return textResponse(`read=${prompt}=ac_action,,1,,,NO,,,,12345678*,,,,,no`);
    }

    if (acAction === '8') {
        const parts = devices.map((device) => {
            const temp = formatSpeakableNumber(device.measurements?.temperature);
            const hum = formatSpeakableNumber(device.measurements?.humidity);
            return `ב${roomName(device)} הטמפרטורה היא ${temp} מעלות והלחות היא ${hum} אחוז`;
        });
        return textResponse(`id_list_message=t-${parts.join(' ')}&`);
    }

    if (acAction === '3' && !acVal) {
        return textResponse(`read=t-הקש את המעלות הרצויות או כוכבית ליציאה=ac_val,,,,,NO,,,,,,,,,no`);
    }

    if (acAction === '4' && !acVal) {
        return textResponse(`read=t-לקירור הקש 1 לחימום הקש 2 לאוורור הקש 3 לייבוש הקש 4 לאוטומט הקש 5 ליציאה הקש כוכבית=ac_val,,1,,,NO,,,,12345*,,,,,no`);
    }

    if (acAction === '5' && !acVal) {
        return textResponse(`read=t-לנמוך הקש 1 לבינוני הקש 2 לגבוה הקש 3 לאוטומט הקש 4 ליציאה הקש כוכבית=ac_val,,1,,,NO,,,,1234*,,,,,no`);
    }

    if (acAction === '6' && !acVal) {
        return textResponse(`read=t-לעצירת התריסים הקש 1 לתנועה רציפה הקש 2 לקיבוע למעלה הקש 3 לקיבוע באמצע הקש 4 לקיבוע למטה הקש 5 ליציאה הקש כוכבית=ac_val,,1,,,NO,,,,12345*,,,,,no`);
    }

    if (acAction === '7' && !acVal) {
        return textResponse(`read=t-להדלקת הנורית במזגן הקש 1 לכיבוי הנורית הקש 2 ליציאה הקש כוכבית=ac_val,,1,,,NO,,,,12*,,,,,no`);
    }

    const stateUpdates = {};

    if (acAction === '1') {
        stateUpdates.on = true;
    } else if (acAction === '2') {
        stateUpdates.on = false;
    } else if (acAction === '3') {
        stateUpdates.targetTemperature = parseInt(acVal);
    } else if (acAction === '4') {
        const modesMap = { '1': 'cool', '2': 'heat', '3': 'fan', '4': 'dry', '5': 'auto' };
        stateUpdates.mode = modesMap[acVal];
    } else if (acAction === '5') {
        const fansMap = { '1': 'low', '2': 'medium', '3': 'high', '4': 'auto' };
        stateUpdates.fanLevel = fansMap[acVal];
    } else if (acAction === '6') {
        const swingsMap = { '1': 'stopped', '2': 'rangeFull', '3': 'fixedTop', '4': 'fixedMiddle', '5': 'fixedBottom' };
        stateUpdates.swing = swingsMap[acVal];
    } else if (acAction === '7') {
        const lightMap = { '1': 'on', '2': 'off' };
        stateUpdates.light = lightMap[acVal];
    }

    const sendToDevice = async (device) => {
        try {
            const res = await fetch(`https://home.sensibo.com/api/v2/pods/${device.id}/acStates?apiKey=${apiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ acState: stateUpdates })
            });
            return res.ok;
        } catch (e) {
            return false;
        }
    };

    // שליחה לכל המכשירים במקביל, וחזרה על השליחה פעמיים
    const succeeded = new Array(devices.length).fill(false);
    for (let round = 0; round < SEND_TIMES; round++) {
        if (round > 0) await sleep(DELAY_BETWEEN_SENDS_MS);
        const results = await Promise.all(devices.map(sendToDevice));
        results.forEach((ok, i) => { if (ok) succeeded[i] = true; });
    }

    const failedRooms = devices.filter((_, i) => !succeeded[i]).map(roomName);

    if (failedRooms.length === 0) {
        return textResponse("id_list_message=t-הפעולה בוצעה בהצלחה&");
    }
    if (failedRooms.length === devices.length) {
        return textResponse("id_list_message=t-שגיאה בביצוע הפעולה מול המזגן&");
    }
    return textResponse(`id_list_message=t-הפעולה בוצעה אך נכשלה ב${failedRooms.join(' וב')}&`);
}
