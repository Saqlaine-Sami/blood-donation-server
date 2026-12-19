import "dotenv/config";
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);
const db = client.db(process.env.DB_NAME || "bloodDonation");

try {
    const admin = await db.collection("user").findOne({ email: "admin@bloodapp.com" });
    if (!admin) throw new Error("Register admin@bloodapp.com first");
    if (await db.collection("requests").countDocuments({ demo: true })) {
        throw new Error("Demo data already exists. Nothing was added.");
    }

    const now = new Date();
    const avatar = (name) => `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0f766e&color=fff&size=200`;
    const donors = [
        ["Rafiq Ahmed", "A+", "Dhaka", "Savar"], ["Sumaiya Khan", "B+", "Dhaka", "Dhamrai"],
        ["Tanvir Hossain", "O+", "Dhaka", "Keraniganj"], ["Nusrat Jahan", "AB+", "Chattogram", "Hathazari"],
        ["Imran Khalil", "O-", "Dhaka", "Savar"], ["Farhana Akter", "A-", "Rajshahi", "Paba"],
        ["Mahmud Hasan", "B-", "Sylhet", "Beanibazar"], ["Shirin Sultana", "AB-", "Khulna", "Dumuria"],
    ].map(([name, bloodGroup, district, upazila], i) => ({
        name, email: `demo.donor${i + 1}@bloodapp.com`, emailVerified: false, image: avatar(name),
        bloodGroup, district, upazila, role: "donor", status: "active", createdAt: now, updatedAt: now,
    }));
    await db.collection("user").insertMany(donors);

    const donor = { id: "demo", name: "Karim Hasan", email: "donor@bloodapp.com" };
    const places = [
        ["Dhaka Medical College Hospital", "Shahbag, Dhaka"], ["Square Hospital", "Panthapath, Dhaka"],
        ["Enam Medical College Hospital", "Savar Bazar, Dhaka"], ["Chattogram Medical College Hospital", "Panchlaish, Chattogram"],
    ];
    const rows = [
        ["Ayesha Siddika", "A+", "Dhaka", "Savar", "pending"], ["Kamal Uddin", "B+", "Dhaka", "Dhamrai", "pending"],
        ["Rina Begum", "O+", "Dhaka", "Keraniganj", "pending"], ["Sohel Rana", "AB+", "Chattogram", "Hathazari", "pending"],
        ["Mitu Akter", "O-", "Dhaka", "Savar", "pending"], ["Jahid Hasan", "A-", "Rajshahi", "Paba", "pending"],
        ["Lipi Khatun", "B-", "Sylhet", "Beanibazar", "pending"], ["Anis Mia", "AB-", "Khulna", "Dumuria", "pending"],
        ["Poly Das", "A+", "Dhaka", "Savar", "inprogress"], ["Habib Ullah", "O+", "Dhaka", "Dhamrai", "inprogress"],
        ["Selina Parvin", "B+", "Dhaka", "Keraniganj", "done"], ["Rubel Khan", "A+", "Dhaka", "Savar", "canceled"],
    ];
    const requests = rows.map(([recipientName, bloodGroup, district, upazila, status], i) => {
        const [hospital, address] = places[i % places.length];
        const date = new Date(now.getTime() + 86400000 * (i + 3)).toISOString().slice(0, 10);
        return {
            recipientName, bloodGroup, district, upazila, hospital, address, date, time: `${9 + (i % 8)}:00`,
            message: "Blood needed urgently for a scheduled treatment.", status,
            ...(["inprogress", "done"].includes(status) && { donor }),
            requesterId: admin._id.toString(), requesterName: admin.name, requesterEmail: admin.email,
            createdAt: new Date(now.getTime() - 60000 * (rows.length - i)), demo: true,
        };
    });
    await db.collection("requests").insertMany(requests);
    console.log(`Added ${donors.length} donors and ${requests.length} donation requests.`);
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    await client.close();
}