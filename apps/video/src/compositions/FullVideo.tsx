import { Sequence, Series } from 'remotion';
import { HelloAlgorithm } from './HelloAlgorithm';
import { ThetaSketchIntro } from './ThetaSketchIntro';
import { CardinalityProblem } from './CardinalityProblem';

export const FullVideo = () => {
  return (
    <Series>
      <Series.Sequence durationInFrames={150}>
        <Sequence from={0} durationInFrames={180}>
          <HelloAlgorithm />
        </Sequence>
        <Sequence from={30} durationInFrames={60}>
          <ThetaSketchIntro />
        </Sequence>
      </Series.Sequence>
      <Series.Sequence durationInFrames={180}>
        <ThetaSketchIntro />
      </Series.Sequence>
      <Series.Sequence durationInFrames={160}>
        <CardinalityProblem />
      </Series.Sequence>
    </Series>
  );
};
