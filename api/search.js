import duckdb from 'duckdb';

const PARQUET_URL = "https://huggingface.co/datasets/aryan620501/Inddatainonefile/resolve/main/users_data.parquet";

let db = null;
let conn = null;

async function getConnection() {
  if (!db) {
    db = new duckdb.Database(':memory:');
    conn = db.connect();

    await new Promise((resolve, reject) => {
      conn.run("INSTALL httpfs; LOAD httpfs;", (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    await new Promise((resolve, reject) => {
      conn.run(`CREATE OR REPLACE VIEW users_view AS SELECT * FROM read_parquet('${PARQUET_URL}')`, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
  return conn;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ status: "error", message: "Only GET allowed" });
  }

  const mobile = req.query.mobile;

  if (!mobile) {
    return res.status(400).json({
      status: "error",
      message: "mobile parameter required. Example: /api/search?mobile=9876543210"
    });
  }

  try {
    const connection = await getConnection();

    const query = `
      SELECT mobile, name, fname, address, alt, circle, id, email
      FROM users_view
      WHERE CAST(mobile AS VARCHAR) = ?
      LIMIT 5
    `;

    const rows = await new Promise((resolve, reject) => {
      connection.all(query, [String(mobile).trim()], (err, result) => {
        if (err) reject(err);
        else resolve(result);
      });
    });

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: `Number ${mobile} nahi mila`
      });
    }

    return res.status(200).json({
      status: "success",
      mobile: mobile,
      total: rows.length,
      data: rows
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      status: "error",
      message: error.message
    });
  }
}
