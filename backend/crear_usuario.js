const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath);

// 👤 Usuario a registrar
const usuario = {
  username: 'Uci',          // Debe coincidir con tu campo en la tabla
  password: 'Ucigs24',       // Contraseña sin cifrar
  rol: 'Uci',               // 'admin' o 'servicio'
  servicio: 'Uci'              // Solo aplica si rol === 'servicio'
};

// 🔐 Cifrado de la contraseña y registro
bcrypt.hash(usuario.password, 10, (err, hash) => {
  if (err) return console.error('❌ Error al cifrar contraseña:', err);

  const sql = `
    INSERT INTO usuarios (username, password, rol, servicio)
    VALUES (?, ?, ?, ?)
  `;

  db.run(sql, [usuario.username, hash, usuario.rol, usuario.servicio], function (err) {
    if (err) return console.error('❌ Error al insertar usuario:', err.message);
    console.log('✅ Usuario creado con ID:', this.lastID);
    db.close();
  });
});
