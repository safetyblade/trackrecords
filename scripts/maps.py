"""Pass the f1-circuits repository at the revision below. Geometry is a geographic reference."""
import sys,json,math,pathlib
maps={}
for item in ('monza:it-1922:Italy spa-francorchamps:be-1925:Belgium suzuka:jp-1962:Japan silverstone:gb-1948:UK circuit-de-monaco:mc-1929:Monaco melbourne:au-1953:Australia shanghai:cn-2004:China barcelona:es-1991:Spain montreal:ca-1978:Canada hungaroring:hu-1986:Hungary interlagos:br-1940:Brazil singapore:sg-2008:Singapore abu-dhabi:ae-2009:UAE sepang:my-1999:Malaysia mugello:it-1914:Italy austin:us-2012:USA spielberg:at-1969:Austria bahrain:bh-2002:Bahrain zandvoort:nl-1948:Netherlands imola:it-1953:Italy baku:az-2016:Azerbaijan mexico:mx-1962:Mexico miami:us-2022:USA las-vegas:us-2023:USA').split():
 key,f,country=item.split(':')
 feature=json.load(open(pathlib.Path(sys.argv[1])/'circuits'/(f+'.geojson')))['features'][0]
 meta=feature['properties']
 xy=feature['geometry']['coordinates']
 xs=[p[0]*math.cos(math.radians(xy[0][1])) for p in xy]
 ys=[-p[1] for p in xy]
 scale=.86/max(max(xs)-min(xs),max(ys)-min(ys))
 def val(a,i):return round(.5+(a[i]-(max(a)+min(a))/2)*scale,5)
 maps[key]=dict(country=country,location=meta['Location'],name=meta['Name'],meters=meta['length'],source='https://github.com/bacinger/f1-circuits/blob/fda4a2f74728fa033c81ba8d3b628966a4a095d2/circuits/'+f+'.geojson',line=[[val(xs,i),val(ys,i)] for i in range(len(xy))])
json.dump(maps,open('scripts/maps.json','w'))
