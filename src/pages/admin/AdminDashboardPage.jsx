import MatchSync from './components/MatchSync';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import '../../styles/admin.css';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useRef, useState } from 'react';
import { getCroppedImg } from '../../utils/imageHelpers';
import { adminService } from '../../services/adminService';
import { validateRequired } from '../../utils/validators';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import SearchableSelect from '../../components/ui/SearchableSelect';
import ImageCropper from './components/ImageCropper';
import { PLAYER_STATUSES, ROSTER_GROUPS, PRODUCT_CATEGORIES, GROUP_OPTIONS, GROUPED_POSITION_OPTIONS } from '../../constants';
import { MATCH_STATUS, ORDER_STATUS, USER_ROLES, USER_STATUS } from '../../constants/types';
import { getPositionGroup, matchesPositionFilter } from '../../utils/playerPosition';

const PLAYER_FORM_INITIAL_STATE = {
  first_name: '',
  last_name: '',
  nickname: '',
  shirt_number: '',
  position: 'GK',
  secondary_position: '',
  foot: 'right',
  country: '',
  birth_date: '',
  height: '',
  weight: '',
  is_active: true,
  roster_group: 'official',
  birth_province: '',
  instagram: '',
  status: 'active',
};

const MATCH_FORM_INITIAL_STATE = {
  league: '',
  season: '',
  matchday: '',
  date: '',
  home_team: '',
  away_team: '',
  home_score: '',
  away_score: '',
  status: MATCH_STATUS.SCHEDULED,
};

const PRODUCT_FORM_INITIAL_STATE = {
  name: '',
  description: '',
  price: '',
  stock: '',
  category: PRODUCT_CATEGORIES.JERSEY,
  active: true,
};

const NOTIFICATION_FORM_INITIAL_STATE = {
  title: '',
  message: '',
  target: 'all',
  profile_id: '',
};

const emptyMatchStats = {
    player_id: '',
    minutes: 0,
    goals: 0,
    assists: 0,
    rating: 0,
    shots: 0,
    passes: 0,
    dribbles: 0,
    tackles: 0,
    yellow_cards: 0,
    red_cards: 0,
    pass_accuracy: 0,
    dribble_success: 0,
  };

const sections = {
  dashboard: 'Overview', players: 'Players', matches: 'Matches',
  products: 'Products', orders: 'Orders', users: 'Members', notifications: 'Notifications',
};

async function fetchSection(section) {
  switch (section) {
    case 'dashboard': {
      const [stats, recentActivity] = await Promise.all([adminService.getDashboardStats(), adminService.getRecentActivity()]);
      return { stats, recentActivity };
    }
    case 'players': return { players: await adminService.getPlayers() };
    case 'matches': {
      const [matches, players] = await Promise.all([adminService.getMatches(), adminService.getPlayers()]);
      return { matches, players };
    }
    case 'products': return { products: await adminService.getProducts() };
    case 'orders': return { orders: await adminService.getOrders() };
    default: return { users: await adminService.getUsers() };
  }
}

function localDateTime(date) {
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function AdminDashboardPage() {
  const { user: account } = useAuth();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const activeSection = Object.hasOwn(sections, tab) ? tab : 'dashboard';
  const [actionError, setError] = useState('');
  const [editor, setEditor] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('');
  const [visibility, setVisibility] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, error: queryError, isLoading: loading, isFetching, refetch } = useQuery({
    queryKey: ['admin', account.id, activeSection],
    gcTime: 0, staleTime: 0,
    queryFn: () => fetchSection(activeSection),
  });
  const { stats, recentActivity = [], players = [], matches = [], products = [], orders = [], users = [] } = data ?? {};
  const members = users.filter(u => [u.email, u.username, u.display_name].join(' ').toLowerCase().includes(memberSearch.trim().toLowerCase()));
  const visibleOrders = orders.filter(o => !orderFilter || o.status === orderFilter);
  const error = actionError || queryError?.message;
  function setActiveSection(section) {
    setError('');
    setNotificationMessage('');
    setParams({ tab: section });
    window.scrollTo(0, 0);
  }
  async function save(action) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotificationMessage('');
    try { await action(); } finally { setBusy(false); }
  }
  const loadAdminData = async () => {
    setError('');
    if (activeSection === 'players') client.invalidateQueries({ queryKey: ['squad'] });
    if (activeSection === 'matches') client.invalidateQueries({ queryKey: ['upcoming-matches'] });
    const result = await refetch();
    if (!result.error) setNotificationMessage('Changes saved.');
  };

  const [playerForm, setPlayerForm] = useState(PLAYER_FORM_INITIAL_STATE);
  const [playerEditId, setPlayerEditId] = useState(null);
  const [playerSearch, setPlayerSearch] = useState('');
  const [playerPositionFilter, setPlayerPositionFilter] = useState('All');
  const [playerStatusFilter, setPlayerStatusFilter] = useState('All');
  const [requestedPage, setPlayerPage] = useState(1);
  const [playerPageSize] = useState(6);
  const [playerStats, setPlayerStats] = useState(null);
  const [selectedPlayerStatsId, setSelectedPlayerStatsId] = useState('');
  const [playerStatsForm, setPlayerStatsForm] = useState({
    matches: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goals: 0,
    assists: 0,
    clean_sheets: 0,
    shots: 0,
    shots_on_target: 0,
    passes: 0,
    pass_accuracy: 0,
    dribbles: 0,
    dribble_success: 0,
    tackles: 0,
    interceptions: 0,
    yellow_cards: 0,
    red_cards: 0,
    rating_average: 0,
    minutes_played: 0,
  });

  const [matchForm, setMatchForm] = useState(MATCH_FORM_INITIAL_STATE);
  const [matchEditId, setMatchEditId] = useState(null);
  const [matchSearch, setMatchSearch] = useState('');
  const [selectedMatchStatsId, setSelectedMatchStatsId] = useState('');
  const [matchStatsForm, setMatchStatsForm] = useState(emptyMatchStats);
  const statsRequest = useRef(0);
  const matchStats = useQuery({
    queryKey: ['admin', account.id, 'match-stats', selectedMatchStatsId],
    enabled: activeSection === 'matches' && Boolean(selectedMatchStatsId),
    queryFn: () => adminService.getMatchStats(selectedMatchStatsId),
    gcTime: 0, staleTime: 0,
  });

  const [productForm, setProductForm] = useState(PRODUCT_FORM_INITIAL_STATE);
  const [productEditId, setProductEditId] = useState(null);
  const [productSearch, setProductSearch] = useState('');
  const [productImageFile, setProductImageFile] = useState(null);
  const [productImagePreview, setProductImagePreview] = useState('');

  const [notificationForm, setNotificationForm] = useState(NOTIFICATION_FORM_INITIAL_STATE);
  const [notificationMessage, setNotificationMessage] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(null);
  const locations = useQuery({
    queryKey: ['location-options'],
    enabled: activeSection === 'players' && editor === 'players',
    staleTime: Infinity,
    queryFn: async () => {
      const { Country, State } = await import('country-state-city');
      return { countries: Country.getAllCountries(), states: State.getStatesOfCountry };
    },
  });
  const countries = locations.data?.countries ?? [];
  const countryCode = countries.find(c => c.name === playerForm.country)?.isoCode;
  const provinces = countryCode ? locations.data.states(countryCode) : [];
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [isCropping, setIsCropping] = useState(false);
  const [imageToCrop, setImageToCrop] = useState(null);
  const playerFileInputRef = useRef(null);

  const onCropComplete = useCallback((_croppedArea, croppedAreaPixels) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleConfirmCrop = async () => {
    try {
      const croppedImageBlob = await getCroppedImg(imageToCrop, croppedAreaPixels);
      setSelectedFile(croppedImageBlob);
      setPreviewUrl(URL.createObjectURL(croppedImageBlob));
      setIsCropping(false);
    } catch {
      setError('Image crop failed.');
    }
  };

  const filteredPlayers = useMemo(() => {
    return players.filter((player) => {
      const query = playerSearch.toLowerCase();
      const fullName = `${player.first_name || ''} ${player.last_name || ''}`.toLowerCase();
      const matchesSearch = !query || String(player.shirt_number ?? '') === query.replace(/^#/, '') || fullName.includes(query) || (player.nickname || '').toLowerCase().includes(query);
      const positionMatch = matchesPositionFilter(player.position, playerPositionFilter);
      const matchesStatus = playerStatusFilter === 'All' || player.status === playerStatusFilter;
      return (!visibility || (visibility === 'public') === player.is_active) && matchesSearch && positionMatch && matchesStatus;
    });
  }, [visibility, players, playerSearch, playerPositionFilter, playerStatusFilter]);

  const playerPage = Math.min(requestedPage, Math.max(1, Math.ceil(filteredPlayers.length / playerPageSize)));
  const pagedPlayers = useMemo(() => {
    const start = (playerPage - 1) * playerPageSize;
    return filteredPlayers.slice(start, start + playerPageSize);
  }, [filteredPlayers, playerPage, playerPageSize]);

  const filteredMatches = useMemo(() => {
    const query = matchSearch.toLowerCase();
    return matches.filter((match) => {
      const haystack = `${match.home_team || ''} ${match.away_team || ''} ${match.league || ''} ${match.season || ''}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [matches, matchSearch]);

  const filteredProducts = useMemo(() => {
    const query = productSearch.toLowerCase();
    return products.filter((product) => `${product.name || ''} ${product.category || ''}`.toLowerCase().includes(query));
  }, [products, productSearch]);

  const handlePlayerChange = (event) => {
    const { name, value } = event.target;

    if (name === 'birthCountry') {
      setPlayerForm((prev) => ({ ...prev, country: value, birth_province: '' }));
      return;
    }

    if (name === 'photoFile') {
      const file = event.target.files?.[0];
      if (file) {
        if (file.size > 2 * 1024 * 1024) {
          setError('Image files must be smaller than 2MB.');
          event.target.value = '';
          return;
        }
        setImageToCrop(URL.createObjectURL(file));
        setIsCropping(true);
      }
      return;
    }

    setPlayerForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetPlayerForm = () => {
    setPlayerEditId(null);
    setPlayerForm(PLAYER_FORM_INITIAL_STATE);
    setPreviewUrl('');
    setSelectedFile(null);
    if (playerFileInputRef.current) playerFileInputRef.current.value = '';
  };

  const handlePlayerSubmit = async (event) => {
    event.preventDefault();
    const validationErrors = [];

    if (!playerForm.nickname.trim() && !playerForm.first_name.trim()) validationErrors.push('Enter a nickname or first name.');
    if (!validateRequired(playerForm.position)) validationErrors.push('Position is required.');
    if (!validateRequired(playerForm.status)) validationErrors.push('Status is required.');

    if (playerForm.is_active && playerForm.status === 'active' && playerForm.shirt_number !== '' &&
      players.some(p => p.id !== playerEditId && p.is_active && p.shirt_number === Number(playerForm.shirt_number))) {
      validationErrors.push('That shirt number is already in the published squad.');
    }
    if (validationErrors.length) {
      setError(validationErrors.join(' '));
      return;
    }

    try {
      const payload = {
        first_name: playerForm.first_name.trim(),
        last_name: playerForm.last_name.trim(),
        nickname: playerForm.nickname.trim() || null,
        shirt_number: playerForm.shirt_number !== '' ? Number(playerForm.shirt_number) : null,
        position: playerForm.position,
        secondary_position: playerForm.secondary_position.trim() || null,
        foot: playerForm.foot || 'right',
        country: playerForm.country || null,
        birth_date: playerForm.birth_date || null,
        height: playerForm.height ? Number(playerForm.height) : null,
        weight: playerForm.weight ? Number(playerForm.weight) : null,
        roster_group: playerForm.roster_group,
        birth_province: playerForm.birth_province || null,
        instagram: playerForm.instagram.trim() || null,
        status: playerForm.status,
        is_active: playerForm.is_active && playerForm.status === 'active',
      };

      if (playerEditId) {
        await adminService.updatePlayer(playerEditId, payload, selectedFile || null);
      } else {
        await adminService.createPlayer(payload, selectedFile || null);
      }
      resetPlayerForm();
      setEditor('');
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Unable to save player.');
    }
  };

  const handleEditPlayer = (player) => {
    setPlayerEditId(player.id);
    setPlayerForm({
      first_name: player.first_name || '',
      last_name: player.last_name || '',
      nickname: player.nickname || '',
      shirt_number: player.shirt_number ?? '',
      position: player.position || 'GK',
      secondary_position: player.secondary_position || '',
      foot: player.foot || 'right',
      country: player.country || '',
      birth_date: player.birth_date || '',
      height: player.height ?? '',
      weight: player.weight ?? '',
      is_active: player.is_active,
      roster_group: player.roster_group || 'official',
      birth_province: player.birth_province || '',
      instagram: player.instagram || '',
      status: player.status || 'active',
    });
    setPreviewUrl(player.photo_url || '');
    setSelectedFile(null);
    setEditor('players');
    window.scrollTo(0, 0);
  };

  const handleDeletePlayer = async () => {
    if (!confirmDelete?.id) return;
    try {
      await adminService.deletePlayer(confirmDelete.id);
      setConfirmDelete(null);
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Unable to delete player.');
    }
  };

  const handleMatchChange = (event) => {
    const { name, value } = event.target;
    setMatchForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetMatchForm = () => {
    setMatchEditId(null);
    setMatchForm(MATCH_FORM_INITIAL_STATE);
  };

  const handleMatchSubmit = async (event) => {
    event.preventDefault();
    try {
      const payload = {
        league: matchForm.league.trim(),
        season: matchForm.season.trim(),
        matchday: matchForm.matchday.trim(),
        date: new Date(matchForm.date).toISOString(),
        home_team: matchForm.home_team.trim(),
        away_team: matchForm.away_team.trim(),
        home_score: matchForm.home_score !== '' ? Number(matchForm.home_score) : null,
        away_score: matchForm.away_score !== '' ? Number(matchForm.away_score) : null,
        status: matchForm.status,
      };

      if (matchEditId) {
        await adminService.updateMatch(matchEditId, payload);
      } else {
        await adminService.createMatch(payload);
      }
      resetMatchForm();
      setEditor('');
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Unable to save match.');
    }
  };

  const handleEditMatch = (match) => {
    setMatchEditId(match.id);
    setMatchForm({
      league: match.league || '',
      season: match.season || '',
      matchday: String(match.matchday ?? ''),
      date: match.date ? localDateTime(match.date) : '',
      home_team: match.home_team || '',
      away_team: match.away_team || '',
      home_score: match.home_score ?? '',
      away_score: match.away_score ?? '',
      status: match.status || MATCH_STATUS.SCHEDULED,
    });
    setEditor('matches');
    window.scrollTo(0, 0);
  };

  const handleDeleteMatch = async () => {
    if (!confirmDelete?.id) return;
    try {
      await adminService.deleteMatch(confirmDelete.id);
      setConfirmDelete(null);
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Unable to delete match.');
    }
  };

  const handleProductChange = (event) => {
    const { name, value, type, checked } = event.target;
    setProductForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleProductImageChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      setProductImageFile(file);
      setProductImagePreview(URL.createObjectURL(file));
    }
  };

  const resetProductForm = () => {
    setProductEditId(null);
    setProductForm(PRODUCT_FORM_INITIAL_STATE);
    setProductImageFile(null);
    setProductImagePreview('');
  };

  const handleProductSubmit = async (event) => {
    event.preventDefault();
    try {
      const payload = {
        name: productForm.name.trim(),
        description: productForm.description.trim(),
        price: Number(productForm.price),
        stock: Number(productForm.stock),
        category: productForm.category,
        active: productForm.active,
      };

      if (productEditId) {
        await adminService.updateProduct(productEditId, payload, productImageFile || null);
      } else {
        await adminService.createProduct(payload, productImageFile || null);
      }
      resetProductForm();
      setEditor('');
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Unable to save product.');
    }
  };

  const handleEditProduct = (product) => {
    setProductEditId(product.id);
    setProductForm({
      name: product.name || '',
      description: product.description || '',
      price: product.price ?? '',
      stock: product.stock ?? '',
      category: product.category || PRODUCT_CATEGORIES.JERSEY,
      active: product.active ?? true,
    });
    setProductImagePreview(product.image_url || '');
    setProductImageFile(null);
    setEditor('products');
    window.scrollTo(0, 0);
  };

  const handleDeleteProduct = async () => {
    if (!confirmDelete?.id) return;
    try {
      await adminService.deleteProduct(confirmDelete.id);
      setConfirmDelete(null);
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Unable to delete product.');
    }
  };

  const handleOrderStatusChange = async (orderId, status) => {
    try {
      await adminService.updateOrderStatus(orderId, status);
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Unable to update order.');
    }
  };

  const handleUserRoleChange = async (userId, role) => {
    try {
      await adminService.updateUserRole(userId, role);
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Unable to update user role.');
    }
  };

  const handleUserStatusChange = async (userId, status) => {
    try {
      await adminService.updateUserStatus(userId, status);
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Unable to update user status.');
    }
  };

  const handlePlayerStatsSelect = async (playerId) => {
    const request = ++statsRequest.current;
    setPlayerStats(null);
    setSelectedPlayerStatsId(playerId);
    if (!playerId) {
      setPlayerStats(null);
      return;
    }

    try {
      const data = await adminService.getPlayerStats(playerId);
      if (request !== statsRequest.current) return;
      setPlayerStats(data || {});
      setPlayerStatsForm({
        matches: data?.matches ?? 0,
        wins: data?.wins ?? 0,
        draws: data?.draws ?? 0,
        losses: data?.losses ?? 0,
        goals: data?.goals ?? 0,
        assists: data?.assists ?? 0,
        clean_sheets: data?.clean_sheets ?? 0,
        shots: data?.shots ?? 0,
        shots_on_target: data?.shots_on_target ?? 0,
        passes: data?.passes ?? 0,
        pass_accuracy: data?.pass_accuracy ?? 0,
        dribbles: data?.dribbles ?? 0,
        dribble_success: data?.dribble_success ?? 0,
        tackles: data?.tackles ?? 0,
        interceptions: data?.interceptions ?? 0,
        yellow_cards: data?.yellow_cards ?? 0,
        red_cards: data?.red_cards ?? 0,
        rating_average: data?.rating_average ?? 0,
        minutes_played: data?.minutes_played ?? 0,
      });
    } catch (err) {
      setError(err.message || 'Unable to load player stats.');
    }
  };

  const handlePlayerStatsSubmit = async (event) => {
    event.preventDefault();
    if (!selectedPlayerStatsId) return;

    try {
      await adminService.updatePlayerStats(selectedPlayerStatsId, playerStatsForm);
      setNotificationMessage('Player stats saved.');
      await handlePlayerStatsSelect(selectedPlayerStatsId);
    } catch (err) {
      setError(err.message || 'Unable to update player stats.');
    }
  };

  const handleMatchStatsChange = (event) => {
    const { name, value } = event.target;
    if (name === 'player_id') {
      const row = matchStats.data?.find(item => item.player_id === value);
      const fields = Object.entries(emptyMatchStats).map(([key, fallback]) => [key, row?.[key] ?? fallback]);
      setMatchStatsForm({ ...Object.fromEntries(fields), player_id: value });
      return;
    }
    setMatchStatsForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleMatchStatsSubmit = async (event) => {
    event.preventDefault();
    if (!selectedMatchStatsId || !matchStatsForm.player_id) return;

    try {
      const payload = {
        match_id: selectedMatchStatsId,
        player_id: matchStatsForm.player_id,
        minutes: Number(matchStatsForm.minutes) || 0,
        goals: Number(matchStatsForm.goals) || 0,
        assists: Number(matchStatsForm.assists) || 0,
        rating: Number(matchStatsForm.rating) || null,
        shots: Number(matchStatsForm.shots) || 0,
        passes: Number(matchStatsForm.passes) || 0,
        dribbles: Number(matchStatsForm.dribbles) || 0,
        tackles: Number(matchStatsForm.tackles) || 0,
        yellow_cards: Number(matchStatsForm.yellow_cards) || 0,
        red_cards: Number(matchStatsForm.red_cards) || 0,
        pass_accuracy: Number(matchStatsForm.pass_accuracy) || 0,
        dribble_success: Number(matchStatsForm.dribble_success) || 0,
      };

      await adminService.upsertMatchPlayerStats(payload);
      setMatchStatsForm(emptyMatchStats);
      await matchStats.refetch();
      setNotificationMessage('Match stats saved.');
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to save match player stats.');
    }
  };

  const handleNotificationSubmit = () => {
    const { target, profile_id, title, message } = notificationForm;
    const recipients = users.filter(u => target === 'all' || (target === 'admins' ? u.role === USER_ROLES.ADMIN : u.id === profile_id));
    if (!title.trim() || !message.trim() || !recipients.length) {
      setError('Enter a title, message and select at least one recipient.');
      return;
    }
    setConfirmDelete({
      title: 'Send notification?',
      message: title.trim() + ' · ' + recipients.length + ' recipient(s)',
      action: async () => {
        try {
          await adminService.createNotification(recipients.map(u => ({
            profile_id: u.id, title: title.trim(), message: message.trim(), read: false,
          })));
          setNotificationForm(NOTIFICATION_FORM_INITIAL_STATE);
          setNotificationMessage('Notification sent.');
        } catch (err) { setError(err.message || 'Unable to send notification.'); }
      },
    });
  };

  return (
    <div className="office">
      <aside>
        <div className="fc-kicker">Club management</div>
        <nav aria-label="Administration">
          {Object.entries(sections).map(([key, label], i) =>
            <button key={key} disabled={busy} aria-current={activeSection === key ? 'page' : undefined}
              onClick={() => setActiveSection(key)}><small>0{i + 1}</small>{label}</button>)}
        </nav>
      </aside>
      <div className="office-content">
        <header>
          <div><p className="fc-kicker">Swoosh FC &nbsp; / &nbsp; Admin</p><h1>{sections[activeSection]}</h1></div>
          <button disabled={isFetching || busy} onClick={() => { setError(''); setNotificationMessage(''); refetch(); }}>
            {isFetching ? 'Updating…' : '↻ Refresh'}
          </button>
        </header>
        {loading && <LoadingSpinner message="Loading…" />}
        {queryError && !data && <ErrorState message="Could not load this section." onRetry={() => refetch()} />}
        {data && <>
        {error && (
          <div role="alert" className="office-feedback mb-8 border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
        )}
        {notificationMessage && (
          <div role="status" className="office-feedback mb-8 border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-300">{notificationMessage}</div>
        )}

        {activeSection === 'dashboard' && (
          <div className="space-y-10">
            <div className="office-metrics">
              {Object.entries({ users: stats.membersCount, players: stats.playersCount, matches: stats.matchesCount, products: stats.productsCount, orders: stats.ordersCount }).map(([key, count]) =>
                <button key={key} onClick={() => setActiveSection(key)}>
                  <span>{sections[key]} <i>↗︎</i></span><strong>{count ?? '—'}</strong>
                </button>)}
            </div>
            <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="bg-swoosh-card border border-white/10 p-6">
                <h3 className="text-lg uppercase tracking-[0.3em] text-white/70 mb-4">Recent Activity</h3>
                {recentActivity.length ? (
                  <div className="space-y-3">
                    {recentActivity.map((item, index) => (
                      <div key={`${item.type}-${index}`} className="flex items-center justify-between border-b border-white/5 py-3">
                        <span className="text-sm text-white/70">{item.label}</span>
                        <span className="text-[10px] uppercase tracking-[0.3em] text-white/35">{item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}</span>
                      </div>
                    ))}
                  </div>
                ) : <EmptyState title="No activity yet" description="Recent system activity will appear here." />}
              </div>

              <div className="bg-swoosh-card border border-white/10 p-6">
                <h3 className="text-lg uppercase tracking-[0.3em] text-white/70 mb-4">Quick Actions</h3>
                <div className="grid gap-3">
                  {['players', 'matches', 'products', 'orders', 'users'].map((section) => (
                    <button key={section} type="button" onClick={() => setActiveSection(section)} className="border border-white/10 px-4 py-3 text-left text-sm uppercase tracking-[0.2em] text-white/70 hover:border-swoosh-gold/30 hover:text-swoosh-gold transition-all">
                      Manage {sections[section]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'players' && (
          <div className="space-y-8">
            <button className="office-add" onClick={() => {
              resetPlayerForm();
              setEditor(editor === 'players' ? '' : 'players');
            }}>{editor === 'players' ? 'Close form' : '+ Add player'}</button>
            {editor === 'players' && (
            <div className="bg-swoosh-card border border-white/10 p-6">
              <h3 className="text-xl uppercase tracking-[0.3em] mb-6">{playerEditId ? 'Edit Player' : 'Create Player'}</h3>
              <form onSubmit={e => { e.preventDefault(); save(() => handlePlayerSubmit(e)); }} className="grid gap-4 md:grid-cols-2">
                <input name="first_name" value={playerForm.first_name} onChange={handlePlayerChange} placeholder="First name" className="bg-black border border-white/10 p-3" />
                <input name="last_name" value={playerForm.last_name} onChange={handlePlayerChange} placeholder="Last name" className="bg-black border border-white/10 p-3" />
                <input name="nickname" value={playerForm.nickname} onChange={handlePlayerChange} placeholder="Nickname" className="bg-black border border-white/10 p-3" />
                <input name="shirt_number" min="0" type="number" value={playerForm.shirt_number} onChange={handlePlayerChange} placeholder="Shirt number" className="bg-black border border-white/10 p-3" />
                <select name="position" value={playerForm.position} onChange={handlePlayerChange} className="bg-black border border-white/10 p-3" required>
                  {['DEF', 'MID', 'FWD'].includes(playerForm.position) && <option value={playerForm.position}>{playerForm.position}</option>}
                  {GROUPED_POSITION_OPTIONS.map((group) => (
                    <optgroup key={group.group} label={group.group}>
                      {group.positions.map((pos) => <option key={pos} value={pos}>{pos}</option>)}
                    </optgroup>
                  ))}
                </select>
                <select name="secondary_position" value={playerForm.secondary_position} onChange={handlePlayerChange} className="bg-black border border-white/10 p-3">
                  <option value="">None</option>
                  {GROUPED_POSITION_OPTIONS.map((group) => (
                    <optgroup key={group.group} label={group.group}>
                      {group.positions.map((pos) => <option key={pos} value={pos}>{pos}</option>)}
                    </optgroup>
                  ))}
                </select>
                <select name="foot" value={playerForm.foot} onChange={handlePlayerChange} className="bg-black border border-white/10 p-3">
                  <option value="right">Right</option>
                  <option value="left">Left</option>
                  <option value="both">Both</option>
                </select>
                <input type="date" name="birth_date" value={playerForm.birth_date} onChange={handlePlayerChange} className="bg-black border border-white/10 p-3" />
                <input name="height" type="number" value={playerForm.height} onChange={handlePlayerChange} placeholder="Height (cm)" className="bg-black border border-white/10 p-3" />
                <input name="weight" type="number" value={playerForm.weight} onChange={handlePlayerChange} placeholder="Weight (kg)" className="bg-black border border-white/10 p-3" />
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={playerForm.is_active} onChange={event => setPlayerForm(prev => ({ ...prev, is_active: event.target.checked }))} />
                  Show on squad page when active
                </label>
                <select name="roster_group" aria-label="Roster group" value={playerForm.roster_group} onChange={handlePlayerChange} className="bg-black border border-white/10 p-3">
                  {ROSTER_GROUPS.map(group => <option key={group.value} value={group.value}>{group.label}</option>)}
                </select>
                <input name="instagram" type="url" value={playerForm.instagram} onChange={handlePlayerChange} placeholder="Instagram URL" className="bg-black border border-white/10 p-3" />
                <select name="status" value={playerForm.status} onChange={handlePlayerChange} className="bg-black border border-white/10 p-3">
                  {PLAYER_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                </select>
                <input type="file" name="photoFile" ref={playerFileInputRef} onChange={handlePlayerChange} accept="image/*" className="md:col-span-2 bg-black border border-white/10 p-3" />

                <div className="md:col-span-2">
                  {locations.isError && <button type="button" onClick={() => locations.refetch()}>Retry loading countries</button>}
                  <SearchableSelect disabled={!locations.data} options={countries} value={playerForm.country} placeholder={locations.isLoading ? "Loading countries…" : "Select Country"} onSelect={(value) => handlePlayerChange({ target: { name: 'birthCountry', value } })} className="w-full" />
                </div>
                <div className="md:col-span-2">
                  <SearchableSelect options={provinces} value={playerForm.birth_province} placeholder="Select Province/State" disabled={!countryCode} onSelect={(value) => handlePlayerChange({ target: { name: 'birth_province', value } })} className="w-full" />
                </div>

                {isCropping && (
                  <div className="md:col-span-2">
                    <ImageCropper imageToCrop={imageToCrop} crop={crop} zoom={zoom} setCrop={setCrop} setZoom={setZoom} onCropComplete={onCropComplete} onConfirm={handleConfirmCrop} onCancel={() => setIsCropping(false)} />
                  </div>
                )}

                {previewUrl && (
                  <div className="md:col-span-2 flex justify-center">
                    <img src={previewUrl} alt="Player preview" className="w-32 h-40 object-cover border border-swoosh-gold/40" />
                  </div>
                )}

                <div className="md:col-span-2 flex gap-3">
                  <button disabled={busy} type="submit" className="bg-swoosh-gold text-black px-6 py-3 uppercase tracking-[0.3em] text-sm">{playerEditId ? 'Update Player' : 'Create Player'}</button>
                  {playerEditId && <button type="button" onClick={() => { resetPlayerForm(); setEditor(''); }} className="border border-white/10 px-6 py-3 uppercase tracking-[0.3em] text-sm">Cancel</button>}
                </div>
              </form>
            </div>)}

            <div className="bg-swoosh-card border border-white/10 p-6">
              <div className="flex flex-col md:flex-row gap-4 mb-6">
                <input value={playerSearch} onChange={(event) => { setPlayerSearch(event.target.value); setPlayerPage(1); }} placeholder="Name or #number" className="flex-1 bg-black border border-white/10 p-3" />
                <select aria-label="Visibility" className="p-3" value={visibility} onChange={e => { setVisibility(e.target.value); setPlayerPage(1); }}>
                  <option value="">All players</option><option value="public">Published</option><option value="hidden">Hidden</option>
                </select>
                <select value={playerPositionFilter} onChange={(event) => { setPlayerPositionFilter(event.target.value); setPlayerPage(1); }} className="bg-black border border-white/10 p-3">
                  <option value="All">All Positions</option>
                  {GROUP_OPTIONS.map((group) => <option key={group} value={group}>{group}</option>)}
                </select>
                <select value={playerStatusFilter} onChange={(event) => { setPlayerStatusFilter(event.target.value); setPlayerPage(1); }} className="bg-black border border-white/10 p-3">
                  <option value="All">All Status</option>
                  {PLAYER_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                </select>
              </div>

              {pagedPlayers.length ? (
                <div className="space-y-3">
                  {pagedPlayers.map((player) => (
                    <div key={player.id || player.playerId} className="flex flex-col md:flex-row md:items-center justify-between gap-3 border border-white/10 p-4">
                      <div>
                        <p className="font-semibold"><b className="text-swoosh-gold">{player.shirt_number != null && '#' + player.shirt_number + ' · '}</b>{player.nickname || [player.first_name, player.last_name].filter(Boolean).join(' ')}</p>
                        <p className="text-sm text-white/50">{player.position} ({getPositionGroup(player.position)}) • {player.status} • {player.is_active ? player.roster_group : 'Hidden'}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => handleEditPlayer(player)} className="border border-white/10 px-3 py-2 text-xs uppercase tracking-[0.3em]">Edit</button>
                        <button type="button" onClick={() => setConfirmDelete({ type: 'player', id: player.id, title: 'Delete player', message: 'Permanently delete this player? To keep their record, hide them instead.' })} className="border border-red-500/30 px-3 py-2 text-xs uppercase tracking-[0.3em] text-red-300">Delete</button>
                        <button type="button" onClick={() => { handlePlayerStatsSelect(player.id); document.getElementById("career").scrollIntoView(); }} className="border border-swoosh-gold/30 px-3 py-2 text-xs uppercase tracking-[0.3em] text-swoosh-gold">Stats</button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <EmptyState title="No players found" description="Add your first player to start building the squad." />}

              <div className="flex justify-between items-center mt-6 text-sm text-white/50">
                <button type="button" onClick={() => setPlayerPage(playerPage - 1)} disabled={playerPage === 1} className="disabled:opacity-40">Previous</button>
                <span>Page {playerPage} of {Math.max(1, Math.ceil(filteredPlayers.length / playerPageSize))}</span>
                <button type="button" onClick={() => setPlayerPage((prev) => prev + 1)} disabled={playerPage * playerPageSize >= filteredPlayers.length} className="disabled:opacity-40">Next</button>
              </div>
            </div>

            <div className="bg-swoosh-card border border-white/10 p-6">
              <h3 className="text-xl uppercase tracking-[0.3em] mb-4" id="career">Player Career Stats</h3>
              <select disabled={busy} value={selectedPlayerStatsId} onChange={(event) => handlePlayerStatsSelect(event.target.value)} className="w-full bg-black border border-white/10 p-3 mb-6">
                <option value="">Select a player</option>
                {players.map((player) => <option key={player.id || player.playerId} value={player.id}>{player.nickname || [player.first_name, player.last_name].filter(Boolean).join(' ')}</option>)}
              </select>
              {playerStats ? (
                <form onSubmit={e => { e.preventDefault(); save(() => handlePlayerStatsSubmit(e)); }} className="grid gap-4 md:grid-cols-2">
                  {Object.entries(playerStatsForm).map(([key, value]) => (
                    <div key={key}>
                      <label className="block text-[10px] uppercase tracking-[0.3em] text-white/40 mb-2">{key.replace(/_/g, ' ')}</label>
                      <input type="number" min="0" step="any" name={key} value={value} onChange={(event) => setPlayerStatsForm((prev) => ({ ...prev, [key]: event.target.value }))} className="w-full bg-black border border-white/10 p-3" />
                    </div>
                  ))}
                  <div className="md:col-span-2 flex gap-3">
                    <button disabled={busy} type="submit" className="bg-swoosh-gold text-black px-6 py-3 uppercase tracking-[0.3em] text-sm">Save Stats</button>
                  </div>
                </form>
              ) : <EmptyState title="Select a player" description="Choose a player to view and update career statistics." />}
            </div>
          </div>
        )}

        {activeSection === 'matches' && (
          <div className="space-y-8">
            <MatchSync accountId={account.id}/>
            <button className="office-add" onClick={() => {
              resetMatchForm();
              setEditor(editor === 'matches' ? '' : 'matches');
            }}>{editor === 'matches' ? 'Close form' : '+ Add match'}</button>
            {editor === 'matches' && (
            <div className="bg-swoosh-card border border-white/10 p-6">
              <h3 className="text-xl uppercase tracking-[0.3em] mb-6">{matchEditId ? 'Edit Match' : 'Create Match'}</h3>
              <form onSubmit={e => { e.preventDefault(); save(() => handleMatchSubmit(e)); }} className="grid gap-4 md:grid-cols-2">
                <input name="league" value={matchForm.league} onChange={handleMatchChange} placeholder="League" className="bg-black border border-white/10 p-3" />
                <input name="season" value={matchForm.season} onChange={handleMatchChange} placeholder="Season" className="bg-black border border-white/10 p-3" />
                <input name="matchday" value={matchForm.matchday} onChange={handleMatchChange} placeholder="Matchday" className="bg-black border border-white/10 p-3" />
                <input name="date" type="datetime-local" required aria-label="Kickoff (local time)" value={matchForm.date} onChange={handleMatchChange} className="bg-black border border-white/10 p-3" />
                <input name="home_team" value={matchForm.home_team} onChange={handleMatchChange} placeholder="Home team" className="bg-black border border-white/10 p-3" required />
                <input name="away_team" value={matchForm.away_team} onChange={handleMatchChange} placeholder="Away team" className="bg-black border border-white/10 p-3" required />
                <input name="home_score" min="0" type="number" value={matchForm.home_score} onChange={handleMatchChange} placeholder="Home score" className="bg-black border border-white/10 p-3" />
                <input name="away_score" min="0" type="number" value={matchForm.away_score} onChange={handleMatchChange} placeholder="Away score" className="bg-black border border-white/10 p-3" />
                <select name="status" value={matchForm.status} onChange={handleMatchChange} className="bg-black border border-white/10 p-3 md:col-span-2">
                  {Object.values(MATCH_STATUS).map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
                <div className="md:col-span-2 flex gap-3">
                  <button disabled={busy} type="submit" className="bg-swoosh-gold text-black px-6 py-3 uppercase tracking-[0.3em] text-sm">{matchEditId ? 'Update Match' : 'Create Match'}</button>
                  {matchEditId && <button type="button" onClick={() => { resetMatchForm(); setEditor(''); }} className="border border-white/10 px-6 py-3 uppercase tracking-[0.3em] text-sm">Cancel</button>}
                </div>
              </form>
            </div>)}

            <div className="bg-swoosh-card border border-white/10 p-6">
              <input value={matchSearch} onChange={(event) => setMatchSearch(event.target.value)} placeholder="Search matches" className="w-full bg-black border border-white/10 p-3 mb-6" />
              {filteredMatches.length ? filteredMatches.map((match) => (
                <div key={match.id} className="border border-white/10 p-4 mb-4">
                  <div className="flex flex-col md:flex-row justify-between gap-3">
                    <div>
                      <p className="font-semibold">{match.home_team} vs {match.away_team}</p>
                      <p>{match.date && new Date(match.date).toLocaleString()} · {match.status} · {match.home_score ?? '–'} : {match.away_score ?? '–'}</p>
                      <p className="text-sm text-white/50">{match.league} • {match.season} • {match.matchday}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => handleEditMatch(match)} className="border border-white/10 px-3 py-2 text-xs uppercase tracking-[0.3em]">Edit</button>
                      <button type="button" onClick={() => setConfirmDelete({ type: 'match', id: match.id, title: 'Delete match', message: 'This will remove the match record.' })} className="border border-red-500/30 px-3 py-2 text-xs uppercase tracking-[0.3em] text-red-300">Delete</button>
                      <button type="button" disabled={busy} onClick={() => { setSelectedMatchStatsId(selectedMatchStatsId === match.id ? '' : match.id); setMatchStatsForm(emptyMatchStats); }} className="border border-swoosh-gold/30 px-3 py-2 text-xs uppercase tracking-[0.3em] text-swoosh-gold">Stats</button>
                    </div>
                  </div>
                  {selectedMatchStatsId === match.id && (
                    <form onSubmit={e => { e.preventDefault(); save(() => handleMatchStatsSubmit(e)); }} className="mt-4 grid gap-4 md:grid-cols-2">
                      {matchStats.isError && <button type="button" onClick={() => matchStats.refetch()}>Stats unavailable · Retry</button>}
                      <select required disabled={busy || !matchStats.isSuccess || matchStats.isFetching} name="player_id" value={matchStatsForm.player_id} onChange={handleMatchStatsChange} className="bg-black border border-white/10 p-3">
                        <option value="">Select player</option>
                        {players.map((player) => <option key={player.id || player.playerId} value={player.id}>{player.nickname || [player.first_name, player.last_name].filter(Boolean).join(' ')}</option>)}
                      </select>
                      {matchStatsForm.player_id && Object.entries(matchStatsForm).filter(([key]) => key !== 'player_id').map(([key, value]) => (
                        <div key={key}>
                          <label className="block text-[10px] uppercase tracking-[0.3em] text-white/40 mb-2">{key.replace(/_/g, ' ')}</label>
                          <input type="number" min="0" step="any" name={key} value={value} onChange={handleMatchStatsChange} className="w-full bg-black border border-white/10 p-3" />
                        </div>
                      ))}
                      <div className="md:col-span-2 flex gap-3">
                        <button disabled={busy || !matchStatsForm.player_id || !matchStats.isSuccess} type="submit" className="bg-swoosh-gold text-black px-6 py-3 uppercase tracking-[0.3em] text-sm">Save Match Stats</button>
                      </div>
                    </form>
                  )}
                </div>
              )) : <EmptyState title="No matches found" description="Create your first fixture." />}
            </div>
          </div>
        )}

        {activeSection === 'products' && (
          <div className="space-y-8">
            <button className="office-add" onClick={() => {
              resetProductForm();
              setEditor(editor === 'products' ? '' : 'products');
            }}>{editor === 'products' ? 'Close form' : '+ Add product'}</button>
            {editor === 'products' && (
            <div className="bg-swoosh-card border border-white/10 p-6">
              <h3 className="text-xl uppercase tracking-[0.3em] mb-6">{productEditId ? 'Edit Product' : 'Create Product'}</h3>
              <form onSubmit={e => { e.preventDefault(); save(() => handleProductSubmit(e)); }} className="grid gap-4 md:grid-cols-2">
                <input name="name" value={productForm.name} onChange={handleProductChange} placeholder="Product name" className="bg-black border border-white/10 p-3" required />
                <input name="price" min="0" type="number" step="0.01" value={productForm.price} onChange={handleProductChange} placeholder="Price" className="bg-black border border-white/10 p-3" required />
                <input name="stock" min="0" type="number" value={productForm.stock} onChange={handleProductChange} placeholder="Stock" className="bg-black border border-white/10 p-3" required />
                <select name="category" value={productForm.category} onChange={handleProductChange} className="bg-black border border-white/10 p-3">
                  {Object.values(PRODUCT_CATEGORIES).map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
                <textarea name="description" value={productForm.description} onChange={handleProductChange} placeholder="Description" className="md:col-span-2 bg-black border border-white/10 p-3 min-h-[120px]" />
                <label className="md:col-span-2 flex items-center gap-3 text-sm text-white/60">
                  <input type="checkbox" name="active" checked={productForm.active} onChange={handleProductChange} />
                  Active
                </label>
                <input type="file" onChange={handleProductImageChange} accept="image/*" className="md:col-span-2 bg-black border border-white/10 p-3" />
                {productImagePreview && <img src={productImagePreview} alt="Product preview" className="md:col-span-2 w-40 h-40 object-cover border border-swoosh-gold/30" />}
                <div className="md:col-span-2 flex gap-3">
                  <button disabled={busy} type="submit" className="bg-swoosh-gold text-black px-6 py-3 uppercase tracking-[0.3em] text-sm">{productEditId ? 'Update Product' : 'Create Product'}</button>
                  {productEditId && <button type="button" onClick={() => { resetProductForm(); setEditor(''); }} className="border border-white/10 px-6 py-3 uppercase tracking-[0.3em] text-sm">Cancel</button>}
                </div>
              </form>
            </div>)}

            <div className="bg-swoosh-card border border-white/10 p-6">
              <input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Search products" className="w-full bg-black border border-white/10 p-3 mb-6" />
              {filteredProducts.length ? filteredProducts.map((product) => (
                <div key={product.id} className="flex flex-col md:flex-row md:items-center justify-between gap-3 border border-white/10 p-4 mb-3">
                  <div>
                    <p className="font-semibold">{product.name}</p>
                    <p className="text-sm text-white/50">{product.category} • {product.stock} in stock</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => handleEditProduct(product)} className="border border-white/10 px-3 py-2 text-xs uppercase tracking-[0.3em]">Edit</button>
                    <button type="button" onClick={() => setConfirmDelete({ type: 'product', id: product.id, title: 'Delete product', message: 'This removes the product from the catalog.' })} className="border border-red-500/30 px-3 py-2 text-xs uppercase tracking-[0.3em] text-red-300">Delete</button>
                  </div>
                </div>
              )) : <EmptyState title="No products found" description="Add new merchandise to the storefront." />}
            </div>
          </div>
        )}

        {activeSection === 'orders' && (
          <div className="bg-swoosh-card border border-white/10 p-6">
            <select aria-label="Filter orders" value={orderFilter} onChange={e => setOrderFilter(e.target.value)} className="p-3 mb-5">
              <option value="">All orders</option>
              {Object.values(ORDER_STATUS).map(status => <option key={status}>{status}</option>)}
            </select>
            {visibleOrders.length ? visibleOrders.map((order) => (
              <div key={order.id} className="flex flex-col md:flex-row md:items-center justify-between gap-3 border border-white/10 p-4 mb-3">
                <div>
                  <p className="font-semibold">Order {order.id.slice(0, 8)}</p>
                  <p className="text-sm text-white/50">{order.total_price} • {order.status}</p>
                </div>
                <select disabled={busy} aria-label="Order status" value={order.status} onChange={event => {
                  const status = event.target.value;
                  setConfirmDelete({ title: 'Update order', message: order.id.slice(0, 8) + ' · ' + order.status + ' → ' + status, action: () => handleOrderStatusChange(order.id, status) });
                }} className="bg-black border border-white/10 p-3">
                  {Object.values(ORDER_STATUS).map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
              </div>
            )) : <EmptyState title="No orders yet" description="Customer orders will appear here." />}
          </div>
        )}

        {activeSection === 'users' && (
          <div className="bg-swoosh-card border border-white/10 p-6">
            <input aria-label="Find member" placeholder="Find by name or email" className="w-full mb-5 p-3" value={memberSearch} onChange={e => setMemberSearch(e.target.value)} />
            {members.length ? members.map((user) => (
              <div key={user.id} className="flex flex-col md:flex-row md:items-center justify-between gap-3 border border-white/10 p-4 mb-3">
                <div>
                  <p className="font-semibold">{user.display_name || user.email}</p>
                  <p className="text-sm text-white/50">{user.email}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <select aria-label={'Member role ' + user.display_name} disabled={busy || user.id === account.id} value={user.role} onChange={event => {
                    const value = event.target.value;
                    setConfirmDelete({ title: 'Change role', message: (user.display_name || user.email) + ' · ' + user.role + ' → ' + value, action: () => handleUserRoleChange(user.id, value) });
                  }} className="bg-black border border-white/10 p-3">
                    {Object.values(USER_ROLES).map((role) => <option key={role} value={role}>{role}</option>)}
                  </select>
                  <select aria-label={'Member status ' + user.display_name} disabled={busy || user.id === account.id} value={user.status} onChange={event => {
                    const value = event.target.value;
                    setConfirmDelete({ title: 'Change status', message: (user.display_name || user.email) + ' · ' + user.status + ' → ' + value, action: () => handleUserStatusChange(user.id, value) });
                  }} className="bg-black border border-white/10 p-3">
                    {Object.values(USER_STATUS).map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </div>
              </div>
            )) : <EmptyState title="No users found" description="Registered members will appear here." />}
          </div>
        )}

        {activeSection === 'notifications' && (
          <div className="space-y-8">
            <div className="bg-swoosh-card border border-white/10 p-6">
              <h3 className="text-xl uppercase tracking-[0.3em] mb-6">Create Notification</h3>
              <form onSubmit={e => { e.preventDefault(); save(() => handleNotificationSubmit(e)); }} className="grid gap-4 md:grid-cols-2">
                <input name="title" value={notificationForm.title} onChange={(event) => setNotificationForm((prev) => ({ ...prev, title: event.target.value }))} placeholder="Title" className="bg-black border border-white/10 p-3" required />
                <select value={notificationForm.target} onChange={(event) => setNotificationForm((prev) => ({ ...prev, target: event.target.value }))} className="bg-black border border-white/10 p-3">
                  <option value="all">All users</option>
                  <option value="admins">Admins only</option>
                  <option value="specific">Specific user</option>
                </select>
                {notificationForm.target === 'specific' && (
                  <select value={notificationForm.profile_id} onChange={(event) => setNotificationForm((prev) => ({ ...prev, profile_id: event.target.value }))} className="bg-black border border-white/10 p-3 md:col-span-2">
                    <option value="">Select user</option>
                    {users.map((user) => <option key={user.id} value={user.id}>{user.display_name || user.email}</option>)}
                  </select>
                )}
                <textarea name="message" value={notificationForm.message} onChange={(event) => setNotificationForm((prev) => ({ ...prev, message: event.target.value }))} placeholder="Message" className="md:col-span-2 bg-black border border-white/10 p-3 min-h-[120px]" required />
                <div className="md:col-span-2 flex gap-3">
                  <button disabled={busy} type="submit" className="bg-swoosh-gold text-black px-6 py-3 uppercase tracking-[0.3em] text-sm">Send Notification</button>
                </div>
              </form>
            </div>
          </div>
        )}

        </>}
        <ConfirmDialog
          isOpen={Boolean(confirmDelete)}
          onClose={() => setConfirmDelete(null)}
          onConfirm={() => save(() => {
            if (confirmDelete?.action) return confirmDelete.action();
            if (confirmDelete?.type === 'player') return handleDeletePlayer();
            if (confirmDelete?.type === 'match') return handleDeleteMatch();
            if (confirmDelete?.type === 'product') return handleDeleteProduct();
            return null;
          })}
          title={confirmDelete?.title || 'Confirm'}
          message={confirmDelete?.message || 'Are you sure?'}
          confirmText={confirmDelete?.action ? 'Confirm' : 'Delete'}
        />
      </div>
    </div>
  );
}

export default AdminDashboardPage;
