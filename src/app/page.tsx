import source from "../../data/filings.json";
import { Story } from "../components/Story";
export default function Page() { return <Story input={source} />; }
