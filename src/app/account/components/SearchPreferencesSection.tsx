import { memo } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type SearchPreferencesSectionProps = {
  value: "AND" | "OR";
  onChange: (value: "AND" | "OR") => void;
};

function SearchPreferencesSectionComponent({
  value,
  onChange,
}: SearchPreferencesSectionProps) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-sm font-medium text-muted-foreground">
        Mode de recherche par défaut
      </h3>
      <ToggleGroup
        type="single"
        variant="outline"
        value={value}
        onValueChange={(nextValue) => {
          if (nextValue === "AND" || nextValue === "OR") {
            onChange(nextValue);
          }
        }}
        className="flex w-full max-w-md flex-wrap"
      >
        <ToggleGroupItem value="OR" className="flex-1">
          OU
        </ToggleGroupItem>
        <ToggleGroupItem value="AND" className="flex-1">
          ET
        </ToggleGroupItem>
      </ToggleGroup>
      <p className="text-sm text-muted-foreground">
        <span className="font-medium text-foreground">OU</span> élargit les résultats,{" "}
        <span className="font-medium text-foreground">ET</span> les rend plus précis.
      </p>
    </section>
  );
}

export const SearchPreferencesSection = memo(SearchPreferencesSectionComponent);
