#!/bin/bash
# mix.sh bruitages+musique.wav voix.wav sortie.wav : la musique s'efface sous la voix
ffmpeg -v error -y -i "$1" -i "$2" -filter_complex "[1]aresample=44100,aformat=channel_layouts=stereo,asplit[v][k];[0]volume=-4dB[m];[m][k]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=350[d];[d][v]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.2:LRA=11[a]" -map "[a]" -ar 44100 "$3"
