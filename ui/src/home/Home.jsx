import React from 'react'
import SongList from '../song/SongList'

/**
 * The dashboard rendered at "/". The first resource used to be `album`, which made the
 * landing page an album grid; we now show the song list instead, with only the title
 * and artist columns visible (see SongList's `defaultOff`).
 *
 * SongList is normally rendered inside a Resource context, so it needs both props here.
 */
const Home = () => <SongList resource="song" basePath="/song" />

export default Home
