import 'package:flutter/material.dart';
import '../services/supabase_service.dart';

/// Écran Web TV — Haïti Première TV.
///
/// Affiche le flux direct si un flux HLS actif est configuré,
/// sinon un état élégant "hors direct" avec le prochain programme.
/// Aucun flux externe n'est intégré sans autorisation de diffusion.
class TVScreen extends StatefulWidget {
  const TVScreen({super.key});

  @override
  State<TVScreen> createState() => _TVScreenState();
}

class _TVScreenState extends State<TVScreen> {
  final SupabaseService _service = SupabaseService();

  Map<String, dynamic>? _stream;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadStream();
  }

  Future<void> _loadStream() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final data = await _service.getActiveTvStream();
      if (!mounted) return;
      setState(() {
        _stream = data;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Impossible de charger les informations TV.';
      });
    }
  }

  bool get _isLive {
    final stream = _stream;
    if (stream == null) return false;
    return stream['is_live'] == true &&
        stream['is_active'] == true &&
        (stream['hls_url'] as String?)?.isNotEmpty == true;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: RefreshIndicator(
        onRefresh: _loadStream,
        child: _buildBody(),
      ),
    );
  }

  Widget _buildBody() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null) {
      return ListView(
        children: [
          const SizedBox(height: 200),
          const Icon(Icons.tv_off, size: 64, color: Colors.grey),
          const SizedBox(height: 16),
          Center(child: Text(_error!, style: const TextStyle(color: Colors.grey))),
          const SizedBox(height: 16),
          Center(
            child: OutlinedButton.icon(
              onPressed: _loadStream,
              icon: const Icon(Icons.refresh),
              label: const Text('Réessayer'),
            ),
          ),
        ],
      );
    }

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        // Lecteur TV / Direct
        Card(
          clipBehavior: Clip.antiAlias,
          child: AspectRatio(
            aspectRatio: 16 / 9,
            child: Container(
              color: Colors.black,
              child: _isLive
                  ? _LivePlayer(hlsUrl: _stream!['hls_url'] as String)
                  : Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.live_tv, size: 48, color: Colors.white38),
                        const SizedBox(height: 12),
                        const Text(
                          'Hors direct',
                          style: TextStyle(color: Colors.white54, fontWeight: FontWeight.w600),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _stream != null && (_stream!['is_active'] == true)
                              ? 'Aucun direct en cours pour le moment.'
                              : 'La chaîne n\'est pas encore active.',
                          style: const TextStyle(color: Colors.white38, fontSize: 12),
                        ),
                      ],
                    ),
            ),
          ),
        ),

        // Bandeau d'état
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 12),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: _isLive ? const Color(0xFFE1120C) : Colors.grey.shade300,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  _isLive ? '• LIVE' : 'HORS DIRECT',
                  style: TextStyle(
                    color: _isLive ? Colors.white : Colors.black54,
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  _stream?['name']?.toString() ?? 'Haïti Première TV',
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                ),
              ),
            ],
          ),
        ),

        // Prochain programme (si disponible)
        if (!_isLive) ...[
          const Padding(
            padding: EdgeInsets.fromLTRB(4, 8, 4, 8),
            child: Text(
              'Programmation',
              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
            ),
          ),
          if ((_stream?['tv_programs'] as List?)?.isNotEmpty == true)
            ...(_stream!['tv_programs'] as List).map((p) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: const Icon(Icons.schedule),
                    title: Text(
                      p['title']?.toString() ?? 'Programme',
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    subtitle: p['start_at'] != null
                        ? Text('Début : ${_formatDateTime(p['start_at'].toString())}')
                        : null,
                    trailing: p['is_live'] == true
                        ? const Icon(Icons.circle, color: Color(0xFFE1120C), size: 10)
                        : null,
                  ),
                ))
          else
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    const Icon(Icons.calendar_today_outlined, color: Colors.grey),
                    const SizedBox(height: 8),
                    Text(
                      'Aucun programme programmé pour le moment.\n'
                      'Les émissions seront affichées ici dès leur publication.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Colors.grey.shade600, fontSize: 13),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ],
    );
  }

  String _formatDateTime(String iso) {
    try {
      final d = DateTime.parse(iso).toLocal();
      return '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')} à ${d.hour.toString().padLeft(2, '0')}h${d.minute.toString().padLeft(2, '0')}';
    } catch (_) {
      return iso;
    }
  }
}

/// Lecteur direct — affiche l'état de chargement du flux HLS.
/// La lecture HLS adaptative (chewie) sera branchée au lecteur réel
/// dès qu'un flux autorisé est configuré dans l'administration.
class _LivePlayer extends StatelessWidget {
  final String hlsUrl;

  const _LivePlayer({required this.hlsUrl});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.play_circle_outline, size: 56, color: Colors.white70),
          const SizedBox(height: 8),
          Text(
            'Direct disponible',
            style: const TextStyle(color: Colors.white70, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 4),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Text(
              'Lecture du flux HLS en cours d\'intégration.',
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.white38, fontSize: 11),
            ),
          ),
        ],
      ),
    );
  }
}
