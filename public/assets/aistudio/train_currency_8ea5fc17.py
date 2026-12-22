#!/usr/bin/env python3
"""Train a real seven-class banknote classifier, evaluate held-out data, export float32 TFLite."""
import argparse
import json
from pathlib import Path
import numpy as np
import tensorflow as tf

CLASSES=['10','20','50','100','200','500','other']
def main():
    p=argparse.ArgumentParser()
    p.add_argument("dataset",type=Path,help="Contains train/, val/, test/ with one directory per class.")
    p.add_argument("--epochs",type=int,default=15)
    p.add_argument("--output",type=Path,default=Path(__file__).resolve().parents[1]/"backend/android/src/main/assets/model/currency.tflite")
    p.add_argument("--no-pretrained",action="store_true",help="Train backbone from scratch (usually needs substantially more data).")
    args=p.parse_args()
    tf.keras.utils.set_random_seed(17)
    for split in ('train','val','test'):
        for label in CLASSES:
            folder=args.dataset/split/label
            if not folder.is_dir() or len([f for f in folder.rglob('*') if f.suffix.lower() in {'.jpg','.jpeg','.png','.bmp','.gif'}])<5:
                raise SystemExit(f"Need at least five images in {folder}; for meaningful evaluation use much more.")
    def dataset(split):
        ds=tf.keras.utils.image_dataset_from_directory(
            args.dataset/split,class_names=CLASSES,label_mode="int",
            image_size=(224,224),batch_size=24,shuffle=split=='train',seed=17)
        return ds.map(lambda x,y:(tf.cast(x,tf.float32)/255.0,y),num_parallel_calls=tf.data.AUTOTUNE).prefetch(tf.data.AUTOTUNE)
    train,val,test=map(dataset,['train','val','test'])
    data_augmentation=tf.keras.Sequential([
        tf.keras.layers.RandomRotation(.08),
        tf.keras.layers.RandomZoom(.10),
        tf.keras.layers.RandomTranslation(.06,.06),
        tf.keras.layers.RandomContrast(.20),
    ])
    base=tf.keras.applications.MobileNetV2(input_shape=(224,224,3),include_top=False,weights=None if args.no_pretrained else "imagenet",alpha=.75)
    base.trainable=args.no_pretrained
    inputs=tf.keras.Input(shape=(224,224,3),dtype=tf.float32)
    x=data_augmentation(inputs)
    x=tf.keras.layers.Rescaling(2.0,offset=-1.0)(x)
    x=base(x,training=False if not args.no_pretrained else None)
    x=tf.keras.layers.GlobalAveragePooling2D()(x)
    x=tf.keras.layers.Dropout(.25)(x)
    outputs=tf.keras.layers.Dense(len(CLASSES),activation="softmax")(x)
    model=tf.keras.Model(inputs,outputs)
    model.compile(optimizer=tf.keras.optimizers.Adam(1e-3),loss="sparse_categorical_crossentropy",metrics=["accuracy"])
    model.fit(train,validation_data=val,epochs=args.epochs,callbacks=[tf.keras.callbacks.EarlyStopping(monitor="val_loss",patience=4,restore_best_weights=True)])
    y=np.concatenate([labels.numpy() for _,labels in test])
    probabilities=model.predict(test,verbose=0)
    predictions=probabilities.argmax(axis=1)
    sorted_p=np.sort(probabilities,axis=1)
    accepted=(predictions<6)&(sorted_p[:,-1]>=.90)&((sorted_p[:,-1]-sorted_p[:,-2])>=.20)
    info={"label_order":CLASSES,"test_count":int(len(y)),"top1_accuracy":float(np.mean(predictions==y)),"accepted":int(accepted.sum()),"accepted_correct":int(((predictions==y)&accepted).sum()),"other_false_accept":int(((y==6)&accepted).sum()),"per_class":{}}
    for i,k in enumerate(CLASSES):
        mask=y==i
        info["per_class"][k]={"count":int(mask.sum()),"top1_correct":int(((predictions==y)&mask).sum()),"accepted":int((accepted&mask).sum()),"accepted_wrong":int((accepted&mask&(predictions!=y)).sum())}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    converter=tf.lite.TFLiteConverter.from_keras_model(model)
    model_bytes=converter.convert()
    interpreter=tf.lite.Interpreter(model_content=model_bytes)
    interpreter.allocate_tensors()
    assert list(interpreter.get_input_details()[0]['shape'])==[1,224,224,3]
    assert list(interpreter.get_output_details()[0]['shape'])==[1,7]
    assert interpreter.get_input_details()[0]['dtype']==np.float32
    assert interpreter.get_output_details()[0]['dtype']==np.float32
    # Confirm exported model produces comparable probabilities on a batch.
    for images,_ in test.take(1):
        img=images[:1].numpy()
        interpreter.set_tensor(interpreter.get_input_details()[0]['index'],img)
        interpreter.invoke()
        lite=interpreter.get_tensor(interpreter.get_output_details()[0]['index'])
        np.testing.assert_allclose(lite,model.predict(img,verbose=0),rtol=1e-3,atol=1e-3)
    args.output.write_bytes(model_bytes)
    report=args.output.with_suffix(".evaluation.json")
    report.write_text(json.dumps(info,indent=2))
    print(json.dumps(info,indent=2))
    print(f"Exported {args.output}; review held-out evaluation before enabling for users.")
if __name__=="__main__":main()
