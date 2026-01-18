const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const moment = require('moment-timezone');

const app = express();
const PORT = 3000;
const SECRET_KEY = 'clave_super_secreta'; // ⚠️ Cámbiala en producción

const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath);

app.use(cors());
app.use(bodyParser.json());

// ✅ Redirigir '/' a login.html ANTES del static
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/login.html'));
});

// ✅ Luego se sirven los archivos estáticos
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/evidencias', express.static(path.join(__dirname, '../frontend/public/evidencias')));

// ✅ CONFIGURACIÓN MULTER PARA SUBIDA DE ARCHIVOS
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dir = path.join(__dirname, '../frontend/public/evidencias');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});
const upload = multer({ storage });

// ✅ RUTA PARA SUBIR EVIDENCIA
app.post('/subir-evidencia', upload.single('evidencia'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se subió archivo.' });
  res.json({ filename: req.file.filename });
});

// ✅ GUARDAR CHEQUEO CON EVIDENCIA
app.post('/guardar-chequeo-evidencia', upload.any(), (req, res) => {
  try {
    const { sede, servicio } = req.body;
    const respuestas = [];

    const archivoMap = {};
    if (req.files && Array.isArray(req.files)) {
      req.files.forEach(file => {
        archivoMap[file.fieldname] = file.filename;
      });
    }

    let index = 0;
    while (req.body[`p${index}`] !== undefined) {
      const pregunta = req.body[`label_p${index}`] || `Pregunta ${index + 1}`;
      const respuesta = req.body[`p${index}`];
      const observacion = req.body[`obs_p${index}`] || '';
      const evidencia = archivoMap[`file_p${index}`] || null;

      const item = {};
      item[pregunta] = respuesta;
      item[`${pregunta}_observacion`] = observacion;
      item[`${pregunta}_evidencia`] = evidencia;

      respuestas.push(item);
      index++;
    }

    const sql = `INSERT INTO chequeos (sede, servicio, respuestas) VALUES (?, ?, ?)`;
    db.run(sql, [sede, servicio, JSON.stringify(respuestas)], function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true, id: this.lastID });
    });
  } catch (error) {
    console.error('❌ Error procesando evidencia:', error.message);
    res.status(500).json({ error: 'Error al guardar chequeo con evidencia.' });
  }
});


// // // ✅ LOGIN DE USUARIO (CORREGIDO)
app.post('/login', (req, res) => {
  const { username, password } = req.body;

  db.get(`SELECT * FROM usuarios WHERE username = ?`, [username], (err, user) => {
    if (err || !user) return res.status(401).json({ error: 'Usuario no encontrado.' });

    bcrypt.compare(password, user.password, (err, coincide) => {
      if (!coincide) return res.status(403).json({ error: 'Contraseña incorrecta.' });

      const token = jwt.sign({
        id: user.id,
        rol: user.rol,
        servicio: user.servicio
      }, SECRET_KEY, { expiresIn: '8h' });

      res.json({
        token,
        rol: user.rol,
        servicio: user.servicio
      });
    });
  });
});
// ✅ MIDDLEWARE DE AUTENTICACIÓN
function autenticarToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.sendStatus(401);

  jwt.verify(token, SECRET_KEY, (err, usuario) => {
    if (err) return res.sendStatus(403);
    req.usuario = usuario;
    next();
  });
}
// ✅ CREAR TABLAS SI NO EXISTEN
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS pacientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo_identificacion TEXT,
      numero_identificacion TEXT,
      sede TEXT,
      servicio TEXT,
      respuestas TEXT,
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS chequeos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sede TEXT,
      servicio TEXT,
      respuestas TEXT,
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // ✅ TABLA DE USUARIOS PARA INICIO DE SESIÓN
  db.run(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      correo TEXT UNIQUE,
      contraseña TEXT,
      rol TEXT,         -- 'admin' o 'usuario'
      servicio TEXT     -- solo si rol es 'usuario'
    )
  `);
});


app.post('/guardar-paciente', (req, res) => {
  const { tipo, numero, sede, servicio, respuestas } = req.body;
  const fechaColombia = moment().tz('America/Bogota').format('YYYY-MM-DD HH:mm:ss');

  const sql = `
    INSERT INTO pacientes (tipo_identificacion, numero_identificacion, sede, servicio, respuestas, fecha)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.run(sql, [tipo, numero, sede, servicio, JSON.stringify(respuestas), fechaColombia], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, id: this.lastID });
  });
});


app.post('/guardar-chequeo', (req, res) => {
  const { sede, servicio, respuestas } = req.body;
  const fechaColombia = moment().tz('America/Bogota').format('YYYY-MM-DD HH:mm:ss');

  const sql = `
    INSERT INTO chequeos (sede, servicio, respuestas, fecha)
    VALUES (?, ?, ?, ?)
  `;

  db.run(sql, [sede, servicio, JSON.stringify(respuestas), fechaColombia], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, id: this.lastID });
  });
});


// ✅ REINICIAR DATOS
app.delete('/reiniciar-datos', (req, res) => {
  db.serialize(() => {
    db.run('DELETE FROM pacientes', err => {
      if (err) return res.status(500).json({ error: err.message });

      db.run('DELETE FROM chequeos', err2 => {
        if (err2) return res.status(500).json({ error: err2.message });

        res.json({ success: true, message: 'Datos eliminados correctamente.' });
      });
    });
  });
});

app.get('/reiniciar-datos', (req, res) => {
  res.status(405).send('❌ Método no permitido. Usa DELETE para reiniciar los datos.');
});

// ✅ FUNCIÓN PARA CONTAR RESPUESTAS
function procesarRespuestas(rows, filtroPregunta) {
  const conteo = { 'Sí': 0, 'No': 0, 'N/A': 0 };

  rows.forEach(row => {
    try {
      if (!row.respuestas) return;
      const respuestas = JSON.parse(row.respuestas);
      const arreglo = Array.isArray(respuestas) ? respuestas : [respuestas];

      arreglo.forEach(resp => {
        if (resp && typeof resp === 'object') {
          if (filtroPregunta === 'Todas' || !filtroPregunta) {
            Object.values(resp).forEach(val => contar(val));
          } else if (resp[filtroPregunta]) {
            contar(resp[filtroPregunta]);
          }
        }
      });

    } catch (e) {
      console.error("❌ Error al procesar respuestas:", e.message);
    }
  });

  function contar(val) {
    if (val === 'Sí') conteo['Sí']++;
    else if (val === 'No') conteo['No']++;
    else if (val === 'N/A' || val === 'NA') conteo['N/A']++;
  }

  return conteo;
}

// ✅ RESUMEN RESPUESTAS
app.get('/resumen-respuestas', (req, res) => {
  const { sede = '', servicio = '', pregunta = 'Todas', fecha = '' } = req.query;

  const filtros = [];
  const params = [];

  if (sede && sede !== 'Todas') {
    filtros.push('sede = ?');
    params.push(sede);
  }
  if (servicio && servicio !== 'Todos' && servicio !== 'Lista de cheques') {
    filtros.push('servicio = ?');
    params.push(servicio);
  }
  if (fecha) {
    filtros.push('DATE(fecha) = DATE(?)');
    params.push(fecha);
  }

  const where = filtros.length ? 'WHERE ' + filtros.join(' AND ') : '';
  const sqlPac = `SELECT respuestas FROM pacientes ${where}`;
  const sqlChk = `SELECT respuestas FROM chequeos ${where}`;

  if (servicio === 'Lista de cheques') {
    db.all(sqlChk, params, (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      const conteo = procesarRespuestas(rows, pregunta);
      return res.json(conteo);
    });
  } else {
    db.all(sqlPac, params, (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      const conteo = procesarRespuestas(rows, pregunta);
      return res.json(conteo);
    });
  }
});

// ✅ RESUMEN AMBOS — AHORA CON FILTRO DE RANGO DE FECHAS
app.get('/resumen-ambos', (req, res) => {
  const { sede = '', servicio = '', pregunta = 'Todas', inicio = '', fin = '' } = req.query;

  const filtros = [];
  const params = [];

  if (sede && sede !== 'Todas') {
    filtros.push('sede = ?');
    params.push(sede);
  }
  if (servicio && servicio !== 'Todos' && servicio !== 'Lista de cheques') {
    filtros.push('servicio = ?');
    params.push(servicio);
  }
  if (inicio) {
    filtros.push('DATE(fecha) >= DATE(?)');
    params.push(inicio);
  }
  if (fin) {
    filtros.push('DATE(fecha) <= DATE(?)');
    params.push(fin);
  }

  const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
  const sqlPac = `SELECT respuestas FROM pacientes ${where}`;
  const sqlChk = `SELECT respuestas FROM chequeos ${where}`;

  db.all(sqlPac, params, (err, rowsPac) => {
    if (err) return res.status(500).json({ error: err.message });
    const conteoPac = procesarRespuestas(rowsPac, pregunta);

    db.all(sqlChk, params, (err, rowsChk) => {
      if (err) return res.status(500).json({ error: err.message });
      const conteoChk = procesarRespuestas(rowsChk, pregunta);

      res.json({
        pacientes: conteoPac,
        chequeos: conteoChk
      });
    });
  });
});


// ✅ RESUMEN PANEL — CORREGIDO PARA USAR PREGUNTA
app.get('/resumen-panel', (req, res) => {
  const { sede = '', servicio = '', inicio = '', fin = '', pregunta = 'Todas' } = req.query;

  const filtros = [];
  const params = [];

  if (sede) {
    filtros.push("sede = ?");
    params.push(sede);
  }
  if (servicio) {
    filtros.push("servicio = ?");
    params.push(servicio);
  }
  if (inicio) {
    filtros.push("DATE(fecha) >= DATE(?)");
    params.push(inicio);
  }
  if (fin) {
    filtros.push("DATE(fecha) <= DATE(?)");
    params.push(fin);
  }

  const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
  const sqlPac = `SELECT respuestas FROM pacientes ${where}`;
  const sqlChk = `SELECT respuestas FROM chequeos ${where}`;

  db.all(sqlPac, params, (err, rowsPac) => {
    if (err) return res.status(500).json({ error: err.message });

    const conteoPac = procesarRespuestas(rowsPac, pregunta);
    const pacientes = rowsPac.length;

    db.all(sqlChk, params, (err, rowsChk) => {
      if (err) return res.status(500).json({ error: err.message });

      const conteoChk = procesarRespuestas(rowsChk, pregunta);
      const chequeos = rowsChk.length;

      const positivas = (conteoPac['Sí'] || 0) + (conteoChk['Sí'] || 0);
      const mejoras = (conteoPac['No'] || 0) + (conteoChk['No'] || 0);
      const total = positivas + mejoras + (conteoPac['N/A'] || 0) + (conteoChk['N/A'] || 0);
      const porcentaje = total ? Math.round((positivas / total) * 100) : 0;

      res.json({
        pacientes,
        chequeos,
        positivas: porcentaje,
        mejoras
      });
    });
  });
});
 // ✅ NUEVO: Buscar paciente por cédula y devolver sus respuestas completas
app.get('/paciente-detalle', (req, res) => {
  const cedula = req.query.cedula;
  if (!cedula) return res.status(400).json({ error: 'Cédula requerida' });

  const sql = `
    SELECT *
    FROM pacientes
    WHERE numero_identificacion = ?
    ORDER BY fecha DESC
    LIMIT 1
  `;

  db.get(sql, [cedula], (err, row) => {
    if (err) {
      console.error('❌ Error al buscar paciente:', err);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }

    if (!row) return res.status(404).json({ error: 'Paciente no encontrado' });

    let respuestas = {};
    try {
      respuestas = JSON.parse(row.respuestas || '{}');
    } catch (e) {
      console.error('❌ Error al parsear respuestas JSON:', e.message);
    }

    res.json({
      id: row.id,
      tipo: row.tipo_identificacion,
      numero: row.numero_identificacion,
      sede: row.sede,
      servicio: row.servicio,
      fecha: row.fecha,
      respuestas
    });
  });
});

// ✅ NUEVO: SERVICIOS CON MÁS RESPUESTAS POSITIVAS
app.get('/servicios-positivos', (req, res) => {
  const { inicio = '', fin = '' } = req.query;
  const conteoServicios = {};

  const filtros = [];
  const params = [];

  if (inicio) {
    filtros.push("DATE(fecha) >= DATE(?)");
    params.push(inicio);
  }
  if (fin) {
    filtros.push("DATE(fecha) <= DATE(?)");
    params.push(fin);
  }

  const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';

  db.all(`SELECT servicio, respuestas FROM pacientes ${where}`, params, (err, rowsPac) => {
    if (err) return res.status(500).json({ error: err.message });

    rowsPac.forEach(row => {
      try {
        const resp = JSON.parse(row.respuestas);
        const lista = Array.isArray(resp) ? resp : [resp];
        lista.forEach(r => {
          let count = 0;
          for (const val of Object.values(r)) {
            if (val === 'Sí') count++;
          }
          if (!conteoServicios[row.servicio]) conteoServicios[row.servicio] = 0;
          conteoServicios[row.servicio] += count;
        });
      } catch (e) {}
    });

    db.all(`SELECT servicio, respuestas FROM chequeos ${where}`, params, (err2, rowsChk) => {
      if (err2) return res.status(500).json({ error: err2.message });

      rowsChk.forEach(row => {
        try {
          const resp = JSON.parse(row.respuestas);
          const lista = Array.isArray(resp) ? resp : [resp];
          lista.forEach(r => {
            let count = 0;
            for (const val of Object.values(r)) {
              if (val === 'Sí') count++;
            }
            if (!conteoServicios[row.servicio]) conteoServicios[row.servicio] = 0;
            conteoServicios[row.servicio] += count;
          });
        } catch (e) {}
      });

      const resultado = Object.entries(conteoServicios)
        .map(([servicio, si]) => ({ servicio, si }))
        .sort((a, b) => b.si - a.si);

      res.json(resultado);
    });
  });
});
// ✅ NUEVO: DETALLE DE PREGUNTAS POR TIPO (con filtros completos)
// ✅ DETALLE DE PREGUNTAS POR TIPO (ahora maneja nombres de preguntas correctamente)
app.get('/detalle-preguntas', (req, res) => {
  const { tipo = 'pacientes', sede = '', servicio = '', inicio = '', fin = '' } = req.query;

  const tabla = tipo === 'chequeos' ? 'chequeos' : 'pacientes';
  const filtros = [];
  const params = [];

  if (sede) {
    filtros.push('sede = ?');
    params.push(sede);
  }
  if (servicio) {
    filtros.push('servicio = ?');
    params.push(servicio);
  }
  if (inicio) {
    filtros.push('DATE(fecha) >= DATE(?)');
    params.push(inicio);
  }
  if (fin) {
    filtros.push('DATE(fecha) <= DATE(?)');
    params.push(fin);
  }

  const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
  const sql = `SELECT respuestas FROM ${tabla} ${where}`;

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    const detalle = {};

    rows.forEach(row => {
      try {
        const respuestas = JSON.parse(row.respuestas);
        const lista = Array.isArray(respuestas) ? respuestas : [respuestas];

        lista.forEach(item => {
          Object.entries(item).forEach(([key, valor]) => {
            // Evita contar observaciones y evidencias como si fueran preguntas
            if (key.endsWith('_observacion') || key.endsWith('_evidencia')) return;

            if (!detalle[key]) detalle[key] = { 'Sí': 0, 'No': 0, 'N/A': 0 };
            if (valor === 'Sí') detalle[key]['Sí']++;
            else if (valor === 'No') detalle[key]['No']++;
            else if (valor === 'N/A' || valor === 'NA') detalle[key]['N/A']++;
          });
        });
      } catch (e) {
        console.error('❌ Error al procesar respuestas JSON:', e.message);
      }
    });

    const resultado = Object.entries(detalle).map(([pregunta, valores]) => ({
      pregunta,
      ...valores
    }));

    res.json(resultado);
  });
});


// ✅ INICIO: Mostrar login.html por defecto al entrar a /
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/login.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Servidor disponible en http://localhost:${PORT}`);
});

