import { IslandsMetro } from "@graft/islands/IslandsMetro";
import ExpoMetro from "expo/metro-config";

export default IslandsMetro.withIslands(ExpoMetro.getDefaultConfig(import.meta.dirname));
