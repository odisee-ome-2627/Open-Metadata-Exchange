import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '../Button/Button';

export interface SearchFieldProps {
  label: string;
  onSearch: (query: string) => void;
  defaultValue?: string;
  placeholder?: string;
}

// onSearch gets the trimmed query, also an empty one: that clears the search.
export function SearchField({ label, onSearch, defaultValue = '', placeholder }: SearchFieldProps) {
  const id = useId();
  const [query, setQuery] = useState(defaultValue);
  const [shownDefault, setShownDefault] = useState(defaultValue);
  // A new defaultValue, such as the query of the URL after Back, replaces what was typed. Set
  // during render and not with a key, so the field keeps focus after a search.
  if (defaultValue !== shownDefault) {
    setShownDefault(defaultValue);
    setQuery(defaultValue);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(query.trim());
  }

  return (
    <Stack component="form" role="search" direction="row" spacing={2} onSubmit={submit}>
      <TextField
        id={id}
        type="search"
        label={label}
        placeholder={placeholder}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        size="small"
        fullWidth
      />
      <Button type="submit">Search</Button>
    </Stack>
  );
}
