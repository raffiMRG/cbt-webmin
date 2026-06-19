export class LiveStreamViewer {
  constructor(config, sessionId, handlers = {}) {
    this.config = config
    this.sessionId = sessionId
    this.handlers = handlers
    this.peer = null
    this.socket = null
    this.stream = null
    this.videoElements = new Set()
    this.offerCreated = false
    this.pendingIceCandidates = []
  }

  connect() {
    this.peer = new RTCPeerConnection({ iceServers: this.config.ice_servers || [] })
    this.peer.onicecandidate = (event) => {
      if (!event.candidate) return
      this.send('webrtc.ice_candidate', {
        sdp_mid: event.candidate.sdpMid,
        sdp_mline_index: event.candidate.sdpMLineIndex,
        candidate: event.candidate.candidate
      })
    }
    this.peer.ontrack = (event) => {
      this.stream = event.streams[0]
      this.videoElements.forEach((element) => { element.srcObject = this.stream })
      this.handlers.onStream?.(this.stream)
      this.handlers.onStatus?.('live')
    }
    this.peer.onconnectionstatechange = () => {
      const state = this.peer?.connectionState
      if (state === 'failed' || state === 'disconnected') this.handlers.onStatus?.('reconnecting')
      if (state === 'connected') this.handlers.onStatus?.('live')
      if (state === 'closed') this.handlers.onStatus?.('stopped')
    }
    const separator = this.config.websocket_url.includes('?') ? '&' : '?'
    this.socket = new WebSocket(`${this.config.websocket_url}${separator}token=${encodeURIComponent(this.config.token)}`)
    this.socket.onopen = async () => {
      this.handlers.onStatus?.('permission_required')
      this.send('stream.requested', { quality_profile: 'gallery-low' })
      await this.createOffer()
    }
    this.socket.onmessage = async (event) => {
      const message = JSON.parse(event.data)
      const payload = message.payload || {}
      if (message.type === 'stream.started') {
        if (!this.offerCreated) await this.createOffer()
        else if (!this.peer?.remoteDescription && this.peer?.localDescription) {
          this.send('webrtc.offer', { type: this.peer.localDescription.type, sdp: this.peer.localDescription.sdp })
        }
      }
      if (message.type === 'webrtc.answer') {
        await this.peer?.setRemoteDescription({ type: 'answer', sdp: payload.sdp })
        for (const candidate of this.pendingIceCandidates.splice(0)) await this.peer?.addIceCandidate(candidate)
      }
      if (message.type === 'webrtc.ice_candidate' && payload.candidate) {
        const candidate = { sdpMid: payload.sdp_mid, sdpMLineIndex: payload.sdp_mline_index, candidate: payload.candidate }
        if (this.peer?.remoteDescription) await this.peer.addIceCandidate(candidate)
        else this.pendingIceCandidates.push(candidate)
      }
      if (message.type.startsWith('stream.')) this.handlers.onStatus?.(message.type.replace('stream.', ''))
    }
    this.socket.onerror = () => this.handlers.onStatus?.('failed')
    this.socket.onclose = () => this.handlers.onStatus?.('stopped')
  }

  async createOffer() {
    if (this.offerCreated) return
    this.offerCreated = true
    try {
      const offer = await this.peer.createOffer({ offerToReceiveVideo: true, offerToReceiveAudio: false })
      await this.peer.setLocalDescription(offer)
      this.send('webrtc.offer', { type: offer.type, sdp: offer.sdp })
      this.handlers.onStatus?.('connecting')
    } catch (error) {
      this.offerCreated = false
      this.handlers.onStatus?.('failed')
      throw error
    }
  }

  send(type, payload = {}) {
    if (this.socket?.readyState !== WebSocket.OPEN) return false
    this.socket.send(JSON.stringify({ type, session_id: this.sessionId, message_id: crypto.randomUUID(), sent_at: new Date().toISOString(), payload }))
    return true
  }

  attachVideo(element) {
    if (!element) return
    this.videoElements.add(element)
    if (this.stream) element.srcObject = this.stream
  }

  detachVideo(element) {
    if (!element) return
    element.srcObject = null
    this.videoElements.delete(element)
  }

  close() {
    this.videoElements.forEach((element) => { element.srcObject = null })
    this.videoElements.clear()
    this.stream?.getTracks().forEach((track) => track.stop())
    this.peer?.close()
    this.socket?.close(1000, 'viewer closed')
    this.peer = null
    this.socket = null
    this.stream = null
    this.pendingIceCandidates = []
  }
}
