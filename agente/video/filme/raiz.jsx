// Entrada do Remotion para o filme (3D, telas reais e letreiros). A duração vem das props.
import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { Filme } from './Filme.jsx';

registerRoot(() => (
  <Composition id="Filme" component={Filme} width={1080} height={1920} fps={30} durationInFrames={600} defaultProps={{ duracao: 600, planos: [] }} calculateMetadata={({ props }) => ({ durationInFrames: props.duracao })} />
));
