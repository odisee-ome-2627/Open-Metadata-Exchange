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

// A search form: a labelled field and a Search button. Enter submits too.
export function SearchField({ label, onSearch, defaultValue = '', placeholder }: SearchFieldProps) {
  const id = useId();
  const [query, setQuery] = useState(defaultValue);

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
