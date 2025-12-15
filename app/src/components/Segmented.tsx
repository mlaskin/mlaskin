type Option<T extends string> = {
  value: T;
  label: string;
};

export function Segmented<T extends string>(props: {
  value: T;
  options: Array<Option<T>>;
  onChange: (v: T) => void;
}) {
  const { value, options, onChange } = props;
  return (
    <div className="pill" role="group" aria-label="tool selector">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className="btn"
          onClick={() => onChange(opt.value)}
          style={{
            borderColor:
              opt.value === value ? 'rgba(125, 211, 252, 0.55)' : undefined
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
