type SegmentedControlProps<T extends string> = {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  /** Optional display text per option; defaults to the value itself. */
  renderLabel?: (option: T) => string;
};

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  renderLabel = (option) => option,
}: SegmentedControlProps<T>) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          type="button"
          key={option}
          className="segmented-option"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {renderLabel(option)}
        </button>
      ))}
    </div>
  );
}
