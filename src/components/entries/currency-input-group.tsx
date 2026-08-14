import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";

const RUPEE_SYMBOL = "₹";
const EMPTY_NUMBER_PLACEHOLDER = "0";

function parseNullableNumberInput(rawValue: string): number | null {
  return rawValue === "" ? null : Number(rawValue);
}

type CurrencyInputGroupProps = {
  id: string;
  value: number | null;
  suffix?: string;
  onChange: (value: number | null) => void;
  disabled?: boolean;
};

export function CurrencyInputGroup({ id, value, suffix, onChange, disabled }: CurrencyInputGroupProps) {
  return (
    <InputGroup>
      <InputGroupAddon>
        <InputGroupText>{RUPEE_SYMBOL}</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        id={id}
        type="number"
        value={value ?? ""}
        placeholder={EMPTY_NUMBER_PLACEHOLDER}
        disabled={disabled}
        onChange={(event) => onChange(parseNullableNumberInput(event.target.value))}
      />
      {suffix && (
        <InputGroupAddon align="inline-end">
          <InputGroupText>{suffix}</InputGroupText>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

type UnitInputGroupProps = {
  id: string;
  value: number | null;
  suffix: string;
  step?: number;
  onChange: (value: number | null) => void;
  disabled?: boolean;
};

export function UnitInputGroup({ id, value, suffix, step, onChange, disabled }: UnitInputGroupProps) {
  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        type="number"
        step={step}
        value={value ?? ""}
        placeholder={EMPTY_NUMBER_PLACEHOLDER}
        disabled={disabled}
        onChange={(event) => onChange(parseNullableNumberInput(event.target.value))}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupText>{suffix}</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
}
