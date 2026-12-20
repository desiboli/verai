import { useColorScheme as useRNColorScheme } from "react-native";

export function useColorScheme() {
  const systemColorScheme = useRNColorScheme();
  const colorScheme = systemColorScheme ?? "light";

  return {
    colorScheme: colorScheme as "light" | "dark",
    isDarkColorScheme: colorScheme === "dark",
    setColorScheme: () => {
      console.warn(
        "setColorScheme is not available in bare mode. Color scheme is managed by the system.",
      );
    },
    toggleColorScheme: () => {
      console.warn(
        "toggleColorScheme is not available in bare mode. Color scheme is managed by the system.",
      );
    },
  };
}
