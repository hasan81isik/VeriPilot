import VeriPilotHome from "./VeriPilotHome";
import { AppDataProvider } from "./context/AppDataContext";

export default function App() {
  return (
    <AppDataProvider>
      <VeriPilotHome />
    </AppDataProvider>
  );
}