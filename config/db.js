const sql = require("mssql");

const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_NAME,
  options: {
    encrypt: false, 
    trustServerCertificate: true,
    
    cryptoCredentialsDetails: {
      minVersion: "TLSv1",
    },
    tdsVersion: "7_2", 
  },
};
// تخزين الاتصال في متغير pool لاستخدامه لاحقًا
let pool;
let reconnectPromise;
let reconnectTimer;

const RECONNECT_DELAY_MS = 5000;

const scheduleReconnect = (forceReconnect) => {
  if (reconnectTimer || reconnectPromise) {
    return;
  }

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectDB(forceReconnect).catch((error) => {
      console.error("SQL DB Reconnection Failed:", error);
    });
  }, RECONNECT_DELAY_MS);
};

const connectDB = async (forceReconnect = false) => {
  if (reconnectPromise) {
    return reconnectPromise;
  }
  if (!forceReconnect && pool && pool.connected) {
    return pool;
  }

  reconnectPromise = (async () => {
    if (forceReconnect && pool) {
      pool = null;
      await sql.close();
    }

    pool = await sql.connect(config);
    const activePool = pool;
    activePool.on("error", (error) => {
      console.error("SQL Pool Error:", error);
      if (pool === activePool) {
        scheduleReconnect(true);
      }
    });

    return pool;
  })();

  try {
    return await reconnectPromise;
  } catch (error) {
    reconnectPromise = null;
    scheduleReconnect(forceReconnect);
    throw error;
  } finally {
    reconnectPromise = null;
  }
};

const getPool = () => {
  if (!pool) {
    throw new Error("Database not connected");
  }
  return pool;
};

module.exports = {
  sql,
  connectDB,
  getPool,
};