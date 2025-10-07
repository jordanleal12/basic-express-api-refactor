import { app, PORT, HOST } from "./server.js";

// Run the server
app.listen(PORT, HOST, () => {
  console.log(`ExpressJS Blog API is now running!`);
});
