const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Ruta del archivo de base de datos
const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  // 🧾 Tabla para almacenar evaluaciones de pacientes (por paciente individual)
  db.run(`
    CREATE TABLE IF NOT EXISTS pacientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo_identificacion TEXT,
      numero_identificacion TEXT,
      sede TEXT,
      servicio TEXT,        -- Ej: Urgencias, Hospitalización, UCI, etc.
      respuestas TEXT,      -- JSON con preguntas y respuestas
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 📋 Tabla para listas de chequeo (área física, infraestructura, etc.)
  db.run(`
    CREATE TABLE IF NOT EXISTS chequeos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sede TEXT,
      servicio TEXT,
      respuestas TEXT,      -- JSON con preguntas y respuestas
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 🔐 Tabla para usuarios del sistema (admin y servicios)
  db.run(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      rol TEXT NOT NULL,         -- 'admin' o 'servicio'
      servicio TEXT              -- solo aplica si rol = 'servicio'
    )
  `);

  console.log('✅ Base de datos creada correctamente.');
  db.close();
});
