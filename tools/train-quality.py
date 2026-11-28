"""Train image defect detectors on alternate variants of Kodak benchmark photos."""
from pathlib import Path
import argparse, json
import numpy as np
from PIL import Image, ImageFilter
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler

def features(image):
    rgb = np.asarray(image, dtype=float) / 255
    y = rgb @ [.2126, .7152, .0722]
    z = y[1:-1,1:-1]
    g = (abs(z-y[1:-1,:-2])+abs(z-y[:-2,1:-1]))/2
    c = abs(4*z-y[1:-1,:-2]-y[1:-1,2:]-y[:-2,1:-1]-y[2:,1:-1]).mean()
    r, green, b = rgb.mean(axis=(0,1))
    return [y.mean(),y.std(),(y<.07).mean(),(y>.96).mean(),*np.quantile(y,[.1,.5,.9]),
            r-green,b-green,g.mean(),(g>.055).mean(),c,c/max(.001,g.mean())]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    args = parser.parse_args()
    sources = sorted(args.source.glob('kodim*.png'))
    if len(sources)<18:
        raise ValueError('Provide at least 18 Kodak benchmark photos.')
    x, labels, groups = [],[],[]
    rng = np.random.default_rng(91)
    for index, path in enumerate(sources):
        im = Image.open(path).convert('RGB')
        im.thumbnail((160,160),Image.Resampling.BILINEAR)
        for _ in range(180):
            soft,dark,bright,cast = rng.random(4)<[.36,.28,.24,.31]
            bright = bright and not dark
            sample = im.filter(ImageFilter.GaussianBlur(rng.uniform(1.4,3.5))) if soft else im
            rgb = np.array(sample,dtype=float)/255
            rgb *= rng.uniform(.91,1.08)
            if dark:
                rgb *= rng.uniform(.26,.56)
            if bright:
                rgb *= rng.uniform(1.65,2.5)
            if cast:
                rgb *= rng.permutation([rng.uniform(.57,.75),1,rng.uniform(1.24,1.6)])
            x.append(features(Image.fromarray((np.clip(rgb,0,1)*255).astype('uint8'))))
            labels.append((soft,dark,bright))
            groups.append(index)
    x, labels = np.array(x),np.array(labels)
    train,test = next(GroupShuffleSplit(n_splits=1,test_size=.25,random_state=11).split(x,labels,groups))
    scale = StandardScaler().fit(x[train])
    output = {'mean':scale.mean_.tolist(),'scale':scale.scale_.tolist(),'detectors':{}}
    for column,name in enumerate(('soft','dark','bright')):
        model = LogisticRegression(class_weight='balanced').fit(scale.transform(x[train]),labels[train,column])
        predicted = model.predict(scale.transform(x[test]))
        print(name,balanced_accuracy_score(labels[test,column],predicted))
        output['detectors'][name] = {'weights':model.coef_[0].tolist(),'bias':float(model.intercept_[0])}
    args.output.write_text(json.dumps(output,separators=(',',':'))+'\n')

if __name__=='__main__':
    main()
