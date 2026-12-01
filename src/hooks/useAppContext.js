import { useContext } from 'react';
import { AuthContext, LibraryDataContext, ToastContext } from '../context/contexts';

function useRequiredContext(context, name) {
  const value = useContext(context);
  if (value === null) throw new Error(`${name} debe usarse dentro de su Provider.`);
  return value;
}

export const useAuth = () => useRequiredContext(AuthContext, 'useAuth');
export const useToast = () => useRequiredContext(ToastContext, 'useToast');
export const useLibraryData = () => useRequiredContext(LibraryDataContext, 'useLibraryData');
