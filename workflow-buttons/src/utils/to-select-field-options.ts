type SelectOptionConstant = { value: string; label: string; color: string };

export const toSelectFieldOptions = <TOption extends SelectOptionConstant>(
  options: readonly TOption[],
) =>
  options.map(
    (
      option,
      position,
    ): Pick<TOption, 'value' | 'label' | 'color'> & { position: number } => ({
      value: option.value,
      label: option.label,
      color: option.color,
      position,
    }),
  );
