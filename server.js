const express = require('express');
const mysql = require('mysql2');
const app = express();

// Configuration Express
app.use(express.urlencoded({ extended: true }));
app.set('view engine', 'ejs');

// Connexion MySQL
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'passer',
  database: 'magasin_crud'
});

db.connect(err => {
  if (err) {
    console.error(' Erreur de connexion MySQL');
    return;
  }
  console.log('Connexion à la base de données réussie');
});


app.use((req, res, next) => {
  res.locals.nav = `
    <nav>
      <a href="/">Accueil</a>
      <a href="/ajouter">Ajouter</a>
      <a href="/recherche">Rechercher</a>
      <a href="/stats">Statistiques</a>
      <a href="/vendre">Vendre</a>
    </nav>
  `;
  next();
});


app.get('/', (req, res) => {
  db.query('SELECT * FROM produits', (err, produits) => {
    if (err) return res.status(500).send('Erreur serveur');
    res.render('index', { produits });
  });
});


app.get('/ajouter', (req, res) => {
  res.render('ajouter', { erreur: null, valeurs: {} });
});

app.post('/produits', (req, res) => {
  const { nom, prix, quantite, categorie } = req.body;

  if (!nom || !prix || quantite === '' || !categorie) {
    return res.status(400).render('ajouter', {
      erreur: 'Tous les champs sont obligatoires',
      valeurs: req.body
    });
  }

  if (prix <= 0 || quantite < 0) {
    return res.status(400).render('ajouter', {
      erreur: 'Le prix doit être > 0 et la quantité ≥ 0',
      valeurs: req.body
    });
  }

  db.query(
    'INSERT INTO produits (nom, prix, quantite, categorie) VALUES (?, ?, ?, ?)',
    [nom, prix, quantite, categorie],
    (err, result) => {
      if (err) return res.status(500).send('Erreur SQL');
      res.send(` Produit ajouté avec succès (ID : ${result.insertId})`);
    }
  );
});


app.get('/modifier/:id', (req, res) => {
  db.query('SELECT * FROM produits WHERE id=?', [req.params.id], (err, rows) => {
    if (rows.length === 0)
      return res.status(404).send(' Produit introuvable');
    res.render('modifier', { produit: rows[0], erreur: null });
  });
});

app.post('/produits/:id/modifier', (req, res) => {
  const { nom, prix, quantite, categorie } = req.body;

  if (!nom || !prix || quantite === '' || !categorie)
    return res.status(400).send('Données invalides');

  db.query(
    'UPDATE produits SET nom=?, prix=?, quantite=?, categorie=? WHERE id=?',
    [nom, prix, quantite, categorie, req.params.id],
    () => res.redirect('/')
  );
});


app.post('/produits/:id/supprimer', (req, res) => {
  db.query(
    'SELECT quantite FROM produits WHERE id=?',
    [req.params.id],
    (err, rows) => {
      if (rows[0].quantite > 0)
        return res
          .status(400)
          .send(' Suppression : stock non nul');

      db.query(
        'DELETE FROM produits WHERE id=?',
        [req.params.id],
        () => res.redirect('/')
      );
    }
  );
});


app.get('/recherche', (req, res) => {
  let sql = 'SELECT * FROM produits WHERE 1=1';
  let params = [];

  if (req.query.categorie) {
    sql += ' AND categorie=?';
    params.push(req.query.categorie);
  }
  if (req.query.min) {
    sql += ' AND prix >= ?';
    params.push(req.query.min);
  }
  if (req.query.max) {
    sql += ' AND prix <= ?';
    params.push(req.query.max);
  }
  if (req.query.stock) {
    sql += ' AND quantite > 0';
  }

  db.query(sql, params, (err, produits) => {
    res.render('recherche', {
      produits,
      criteres: req.query
    });
  });
});

app.get('/vendre/:id', (req, res) => {
  db.query(
    'SELECT * FROM produits WHERE id = ?',
    [req.params.id],
    (err, rows) => {
      if (rows.length === 0) {
        return res.status(404).send('Produit introuvable');
      }

      res.render('vendre', {
        produit: rows[0],
        erreur: null
      });
    }
  );
});

app.post('/vendre/:id', (req, res) => {
  const qteVendue = parseInt(req.body.quantite_vendue);

  db.query(
    'SELECT quantite FROM produits WHERE id=?',
    [req.params.id],
    (err, rows) => {
      const stock = rows[0].quantite;

      if (qteVendue <= 0 || qteVendue > stock) {
        return res
          .status(400)
          .send('Quantité invalide ou stock insuffisant');
      }

      db.query(
        'UPDATE produits SET quantite = quantite - ? WHERE id=?',
        [qteVendue, req.params.id],
        () => res.redirect('/')
      );
    }
  );
});




app.get('/stats', (req, res) => {
  const stats = {};
  db.query('SELECT COUNT(*) t FROM produits', (e, r) => {
    stats.total = r[0].t;
    db.query('SELECT SUM(quantite) s FROM produits', (e, r) => {
      stats.stock = r[0].s;
      db.query('SELECT SUM(prix*quantite) v FROM produits', (e, r) => {
        stats.valeur = r[0].v;
        db.query('SELECT ROUND(AVG(prix)) m FROM produits', (e, r) => {
          stats.moyen = r[0].m;
          db.query(
            'SELECT COUNT(*) r FROM produits WHERE quantite=0',
            (e, r) => {
              stats.rupture = r[0].r;
              res.render('statistiques', { stats });
            }
          );
        });
      });
    });
  });
});

app.listen(3000, () =>
  console.log(' Serveur lancé sur http://localhost:3000')
);
