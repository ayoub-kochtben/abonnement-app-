import 'dotenv/config';
import { creerApp } from './app';
import { demarrerOrdonnanceur } from './jobs/scheduler';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 4000;

const app = creerApp();

app.listen(PORT, () => {
  console.log(`Module Gestion des Abonnements — API REST à l'écoute sur le port ${PORT}`);
  demarrerOrdonnanceur();
});
