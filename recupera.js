const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');

const db = new sqlite3.Database('./prisma/dev.db');
const tables = ['GraphNode', 'GraphEdge', 'Opportunity', 'Project', 'Skill', 'Note', 'Message'];
const backup = {};

db.serialize(() => {
  tables.forEach(table => {
    db.all(`SELECT * FROM ${table}`, [], (err, rows) => {
      if (!err && rows) backup[table] = rows;
    });
  });
});

db.close(() => {
  const formattedBackup = {
    nodes: backup['GraphNode'] || [],
    edges: backup['GraphEdge'] || [],
    opportunities: backup['Opportunity'] || [],
    projects: backup['Project'] || [],
    skills: backup['Skill'] || [],
    notes: backup['Note'] || [],
    messages: backup['Message'] || []
  };
  fs.writeFileSync('recupero_dati.json', JSON.stringify(formattedBackup, null, 2));
  console.log("✅ Estrazione completata! File generato: recupero_dati.json");
});