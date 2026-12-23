/**
 * Handles a key press in an editable field of the preview.
 *
 * Every field is a `<textarea>` so long values wrap instead of overflowing. Only the fields
 * marked `is-multiline` (release/submission notes) accept a line break; in every other one
 * Enter commits the value by leaving the field.
 *
 * @param event - The keyboard event of the field.
 */
export function handleFieldKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement;

  if (event.key === 'Enter' && !target.classList.contains('is-multiline')) {
    event.preventDefault();

    target.blur();
  }

  // Keeps the shortcuts of the store page from firing while the user types
  event.stopPropagation();
}
