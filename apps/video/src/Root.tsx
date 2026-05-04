import { Composition } from 'remotion';
import { HelloAlgorithm, ThetaSketchIntro, CardinalityProblem, FullVideo } from './compositions';

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="HelloAlgorithm"
        component={HelloAlgorithm}
        durationInFrames={150}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="ThetaSketchIntro"
        component={ThetaSketchIntro}
        durationInFrames={180}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="CardinalityProblem"
        component={CardinalityProblem}
        durationInFrames={160}
        fps={30}
        width={1920}
        height={1080}
      />
      {/* 150 + 180 + 160 = 490 frames total */}
      <Composition
        id="FullVideo"
        component={FullVideo}
        durationInFrames={490}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
