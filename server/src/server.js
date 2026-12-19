require("dotenv").config({ quiet: true });
const app = require("./app");
const { connectDatabase, describeConnectionError } = require("./config/database");
const { startMonitorWorker } = require("./services/monitorWorker");

const PORT = process.env.PORT || 5000;

async function start() {
    await connectDatabase(process.env.MONGODB_URI);
    // Keep the unauthenticated development API local until authentication is implemented.
    app.listen(Number(PORT), "127.0.0.1", () => {
        console.log(`Server running on port ${PORT}`);
        startMonitorWorker();
        console.log("Monitoring worker started");
    });
}

start().catch((error) => {
    // Avoid logging connection strings or database credentials.
    if (!process.env.MONGODB_URI?.trim()) {
        console.error("MONGODB_URI is missing. Configure it in server/.env.");
    } else {
        console.error(describeConnectionError(error));
    }
    process.exit(1);
});
