// Los tests usan una base aparte: el nombre de la de DATABASE_URL más "_test", en el mismo servidor.
const url = new URL(process.env.DATABASE_URL!);
if (!url.pathname.endsWith('_test')) url.pathname += '_test';
process.env.DATABASE_URL = url.href;
