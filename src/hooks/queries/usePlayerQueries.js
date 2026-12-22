import { useQuery } from '@tanstack/react-query';
import { playerRepository } from '../../repositories/playerRepository';

export function useSquad() {
  return useQuery({
    queryKey: ['squad'],
    staleTime: 0,
    queryFn: () => playerRepository.findActive(),
    select: players => players.map(p => ({
      ...p,
      name: p.nickname || [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Player',
    })),
  });
}
