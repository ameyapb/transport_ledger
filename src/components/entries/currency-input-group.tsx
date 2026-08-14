import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";

const RUPEE_SYMBOL = "₹";

type CurrencyInputGroupProps = {
  id: string;
  value: number;
  suffix?: string;
  onChange: (value: number) => void;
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
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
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
  value: number;
  suffix: string;
  step?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
};

export function UnitInputGroup({ id, value, suffix, step, onChange, disabled }: UnitInputGroupProps) {
  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        type="number"
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupText>{suffix}</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
}
