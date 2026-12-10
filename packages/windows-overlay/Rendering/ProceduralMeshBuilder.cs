using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Windows.Media;
using System.Windows.Media.Media3D;

namespace PetPetOverlay.Rendering
{
    public static class ProceduralMeshBuilder
    {
        public static MaterialGroup CreateClayMaterial(Color baseColor, double specularPower = 32.0, byte specularAlpha = 55)
        {
            MaterialGroup group = new MaterialGroup();
            SolidColorBrush diffuseBrush = new SolidColorBrush(baseColor);
            diffuseBrush.Freeze();
            group.Children.Add(new DiffuseMaterial(diffuseBrush));

            SolidColorBrush specBrush = new SolidColorBrush(Color.FromArgb(specularAlpha, 255, 255, 255));
            specBrush.Freeze();
            group.Children.Add(new SpecularMaterial(specBrush, specularPower));
            group.Freeze();
            return group;
        }

        public static MaterialGroup CreateEmissiveMaterial(Color baseColor, Color glowColor)
        {
            MaterialGroup group = new MaterialGroup();
            SolidColorBrush diffuse = new SolidColorBrush(baseColor);
            diffuse.Freeze();
            SolidColorBrush glow = new SolidColorBrush(glowColor);
            glow.Freeze();
            SolidColorBrush spec = new SolidColorBrush(Color.FromArgb(140, 255, 255, 255));
            spec.Freeze();

            group.Children.Add(new DiffuseMaterial(diffuse));
            group.Children.Add(new EmissiveMaterial(glow));
            group.Children.Add(new SpecularMaterial(spec, 64.0));
            group.Freeze();
            return group;
        }

        public static MeshGeometry3D CreateSphere(double radius, int latSegments = 20, int lonSegments = 28)
        {
            MeshGeometry3D mesh = new MeshGeometry3D();

            for (int lat = 0; lat <= latSegments; lat++)
            {
                double theta = lat * Math.PI / latSegments;
                double sinTheta = Math.Sin(theta);
                double cosTheta = Math.Cos(theta);

                for (int lon = 0; lon <= lonSegments; lon++)
                {
                    double phi = lon * 2.0 * Math.PI / lonSegments;
                    double nx = sinTheta * Math.Cos(phi);
                    double ny = cosTheta;
                    double nz = sinTheta * Math.Sin(phi);

                    mesh.Normals.Add(new Vector3D(nx, ny, nz));
                    mesh.Positions.Add(new Point3D(nx * radius, ny * radius, nz * radius));
                }
            }

            int stride = lonSegments + 1;
            for (int lat = 0; lat < latSegments; lat++)
            {
                for (int lon = 0; lon < lonSegments; lon++)
                {
                    int first = lat * stride + lon;
                    int second = first + stride;

                    // Counter-clockwise winding for outward normal in right-handed WPF 3D
                    mesh.TriangleIndices.Add(first);
                    mesh.TriangleIndices.Add(first + 1);
                    mesh.TriangleIndices.Add(second);

                    mesh.TriangleIndices.Add(second);
                    mesh.TriangleIndices.Add(first + 1);
                    mesh.TriangleIndices.Add(second + 1);
                }
            }

            mesh.Freeze();
            return mesh;
        }

        public static MeshGeometry3D CreateChamferedBox(double width, double height, double depth, double chamfer = 0.04)
        {
            // High-craft superellipsoid / chamfered voxel box with smooth bevel highlights
            const int latSeg = 12;
            const int lonSeg = 20;
            double hx = width * 0.5;
            double hy = height * 0.5;
            double hz = depth * 0.5;
            double minHalf = Math.Max(0.01, Math.Min(hx, Math.Min(hy, hz)));
            double roundRatio = Math.Clamp(chamfer / minHalf, 0.08, 0.65);
            double power = Math.Clamp(roundRatio * 1.4, 0.15, 0.85);

            MeshGeometry3D mesh = new MeshGeometry3D();

            static double SignedPow(double val, double exp)
            {
                return Math.Sign(val) * Math.Pow(Math.Abs(val), exp);
            }

            for (int lat = 0; lat <= latSeg; lat++)
            {
                double v = -Math.PI * 0.5 + (double)lat / latSeg * Math.PI;
                double cv = Math.Cos(v);
                double sv = Math.Sin(v);

                for (int lon = 0; lon <= lonSeg; lon++)
                {
                    double u = -Math.PI + (double)lon / lonSeg * Math.PI * 2.0;
                    double cu = Math.Cos(u);
                    double su = Math.Sin(u);

                    double px = hx * SignedPow(cv, power) * SignedPow(su, power);
                    double py = hy * SignedPow(sv, power);
                    double pz = hz * SignedPow(cv, power) * SignedPow(cu, power);

                    Vector3D n = new Vector3D(
                        SignedPow(cv, 2.0 - power) * SignedPow(su, 2.0 - power) / Math.Max(0.01, hx),
                        SignedPow(sv, 2.0 - power) / Math.Max(0.01, hy),
                        SignedPow(cv, 2.0 - power) * SignedPow(cu, 2.0 - power) / Math.Max(0.01, hz));
                    if (n.LengthSquared > 1e-8)
                    {
                        n.Normalize();
                    }
                    else
                    {
                        n = new Vector3D(0, 1, 0);
                    }

                    mesh.Positions.Add(new Point3D(px, py, pz));
                    mesh.Normals.Add(n);
                }
            }

            int stride = lonSeg + 1;
            for (int lat = 0; lat < latSeg; lat++)
            {
                for (int lon = 0; lon < lonSeg; lon++)
                {
                    int i0 = lat * stride + lon;
                    int i1 = i0 + 1;
                    int i2 = i0 + stride;
                    int i3 = i2 + 1;

                    mesh.TriangleIndices.Add(i0);
                    mesh.TriangleIndices.Add(i1);
                    mesh.TriangleIndices.Add(i2);

                    mesh.TriangleIndices.Add(i2);
                    mesh.TriangleIndices.Add(i1);
                    mesh.TriangleIndices.Add(i3);
                }
            }

            mesh.Freeze();
            return mesh;
        }

        public static MeshGeometry3D CreateCone(double topRadius, double bottomRadius, double height, int radialSegments = 20)
        {
            MeshGeometry3D mesh = new MeshGeometry3D();
            double halfH = height * 0.5;
            double slopeY = (bottomRadius - topRadius) / Math.Max(0.001, height);

            // Side mantle
            for (int i = 0; i <= radialSegments; i++)
            {
                double a = i * 2.0 * Math.PI / radialSegments;
                double ca = Math.Cos(a);
                double sa = Math.Sin(a);

                Vector3D n = new Vector3D(ca, slopeY, sa);
                n.Normalize();

                mesh.Positions.Add(new Point3D(topRadius * ca, halfH, topRadius * sa));
                mesh.Normals.Add(n);

                mesh.Positions.Add(new Point3D(bottomRadius * ca, -halfH, bottomRadius * sa));
                mesh.Normals.Add(n);
            }

            for (int i = 0; i < radialSegments; i++)
            {
                int t0 = i * 2;
                int b0 = t0 + 1;
                int t1 = t0 + 2;
                int b1 = t0 + 3;

                mesh.TriangleIndices.Add(t0);
                mesh.TriangleIndices.Add(t1);
                mesh.TriangleIndices.Add(b0);

                mesh.TriangleIndices.Add(b0);
                mesh.TriangleIndices.Add(t1);
                mesh.TriangleIndices.Add(b1);
            }

            // Bottom cap
            int botCenter = mesh.Positions.Count;
            mesh.Positions.Add(new Point3D(0, -halfH, 0));
            mesh.Normals.Add(new Vector3D(0, -1, 0));
            for (int i = 0; i <= radialSegments; i++)
            {
                double a = i * 2.0 * Math.PI / radialSegments;
                mesh.Positions.Add(new Point3D(bottomRadius * Math.Cos(a), -halfH, bottomRadius * Math.Sin(a)));
                mesh.Normals.Add(new Vector3D(0, -1, 0));
            }
            for (int i = 0; i < radialSegments; i++)
            {
                mesh.TriangleIndices.Add(botCenter);
                mesh.TriangleIndices.Add(botCenter + 1 + i);
                mesh.TriangleIndices.Add(botCenter + 2 + i);
            }

            mesh.Freeze();
            return mesh;
        }

        public static MeshGeometry3D CreateCapsule(double radius, double totalHeight, int latHalf = 8, int lonSegments = 20)
        {
            MeshGeometry3D mesh = new MeshGeometry3D();
            double cylHalf = Math.Max(0.0, (totalHeight - 2.0 * radius) * 0.5);
            int totalRings = latHalf * 2 + 1;

            for (int ring = 0; ring <= totalRings; ring++)
            {
                double theta;
                double yOffset;
                if (ring <= latHalf)
                {
                    theta = (double)ring / latHalf * (Math.PI * 0.5);
                    yOffset = cylHalf;
                }
                else
                {
                    theta = Math.PI * 0.5 + (double)(ring - latHalf) / (totalRings - latHalf) * (Math.PI * 0.5);
                    yOffset = -cylHalf;
                }

                double sinT = Math.Sin(theta);
                double cosT = Math.Cos(theta);

                for (int lon = 0; lon <= lonSegments; lon++)
                {
                    double phi = lon * 2.0 * Math.PI / lonSegments;
                    double nx = sinT * Math.Cos(phi);
                    double ny = cosT;
                    double nz = sinT * Math.Sin(phi);

                    mesh.Positions.Add(new Point3D(nx * radius, ny * radius + yOffset, nz * radius));
                    mesh.Normals.Add(new Vector3D(nx, ny, nz));
                }
            }

            int stride = lonSegments + 1;
            for (int r = 0; r < totalRings; r++)
            {
                for (int lon = 0; lon < lonSegments; lon++)
                {
                    int i0 = r * stride + lon;
                    int i1 = i0 + 1;
                    int i2 = i0 + stride;
                    int i3 = i2 + 1;

                    mesh.TriangleIndices.Add(i0);
                    mesh.TriangleIndices.Add(i1);
                    mesh.TriangleIndices.Add(i2);

                    mesh.TriangleIndices.Add(i2);
                    mesh.TriangleIndices.Add(i1);
                    mesh.TriangleIndices.Add(i3);
                }
            }

            mesh.Freeze();
            return mesh;
        }

        public static MeshGeometry3D CreateTorusSmileArc(double ringRadius, double tubeRadius, int majorSeg = 18, int minorSeg = 12)
        {
            MeshGeometry3D mesh = new MeshGeometry3D();
            const double startAngle = Math.PI * 1.15;
            const double endAngle = Math.PI * 1.85;

            for (int i = 0; i <= majorSeg; i++)
            {
                double u = startAngle + (endAngle - startAngle) * i / majorSeg;
                double cu = Math.Cos(u);
                double su = Math.Sin(u);

                for (int j = 0; j <= minorSeg; j++)
                {
                    double v = j * 2.0 * Math.PI / minorSeg;
                    double cv = Math.Cos(v);
                    double sv = Math.Sin(v);

                    double x = (ringRadius + tubeRadius * cv) * cu;
                    double y = (ringRadius + tubeRadius * cv) * su;
                    double z = tubeRadius * sv;

                    Vector3D n = new Vector3D(cv * cu, cv * su, sv);
                    n.Normalize();

                    mesh.Positions.Add(new Point3D(x, y, z));
                    mesh.Normals.Add(n);
                }
            }

            int stride = minorSeg + 1;
            for (int i = 0; i < majorSeg; i++)
            {
                for (int j = 0; j < minorSeg; j++)
                {
                    int i0 = i * stride + j;
                    int i1 = i0 + 1;
                    int i2 = i0 + stride;
                    int i3 = i2 + 1;

                    mesh.TriangleIndices.Add(i0);
                    mesh.TriangleIndices.Add(i2);
                    mesh.TriangleIndices.Add(i1);

                    mesh.TriangleIndices.Add(i1);
                    mesh.TriangleIndices.Add(i2);
                    mesh.TriangleIndices.Add(i3);
                }
            }

            mesh.Freeze();
            return mesh;
        }

        public static MeshGeometry3D CreateOctahedron(double radius)
        {
            MeshGeometry3D mesh = new MeshGeometry3D();
            Point3D top = new Point3D(0, radius * 1.25, 0);
            Point3D bot = new Point3D(0, -radius * 1.25, 0);
            Point3D px = new Point3D(radius, 0, 0);
            Point3D pz = new Point3D(0, 0, radius);
            Point3D nx = new Point3D(-radius, 0, 0);
            Point3D nz = new Point3D(0, 0, -radius);

            AddFlatTriangle(mesh, top, pz, px);
            AddFlatTriangle(mesh, top, nx, pz);
            AddFlatTriangle(mesh, top, nz, nx);
            AddFlatTriangle(mesh, top, px, nz);

            AddFlatTriangle(mesh, bot, px, pz);
            AddFlatTriangle(mesh, bot, pz, nx);
            AddFlatTriangle(mesh, bot, nx, nz);
            AddFlatTriangle(mesh, bot, nz, px);

            mesh.Freeze();
            return mesh;
        }

        private static void AddFlatTriangle(MeshGeometry3D mesh, Point3D a, Point3D b, Point3D c)
        {
            Vector3D n = Vector3D.CrossProduct(b - a, c - a);
            if (n.LengthSquared > 1e-9)
            {
                n.Normalize();
            }
            int baseIdx = mesh.Positions.Count;
            mesh.Positions.Add(a);
            mesh.Positions.Add(b);
            mesh.Positions.Add(c);
            mesh.Normals.Add(n);
            mesh.Normals.Add(n);
            mesh.Normals.Add(n);
            mesh.TriangleIndices.Add(baseIdx);
            mesh.TriangleIndices.Add(baseIdx + 1);
            mesh.TriangleIndices.Add(baseIdx + 2);
        }

        public static MeshGeometry3D LoadNormalizedWavefrontObj(string filePath)
        {
            if (!File.Exists(filePath))
            {
                return CreateSphere(0.45);
            }

            List<Point3D> verts = new List<Point3D>();
            List<(int A, int B, int C)> tris = new List<(int, int, int)>();

            foreach (string rawLine in File.ReadLines(filePath))
            {
                string line = rawLine.Trim();
                if (line.Length == 0 || line[0] == '#') continue;

                if (line.StartsWith("v ", StringComparison.Ordinal))
                {
                    string[] parts = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                    if (parts.Length >= 4 &&
                        double.TryParse(parts[1], NumberStyles.Float, CultureInfo.InvariantCulture, out double x) &&
                        double.TryParse(parts[2], NumberStyles.Float, CultureInfo.InvariantCulture, out double y) &&
                        double.TryParse(parts[3], NumberStyles.Float, CultureInfo.InvariantCulture, out double z))
                    {
                        verts.Add(new Point3D(x, y, z));
                    }
                }
                else if (line.StartsWith("f ", StringComparison.Ordinal))
                {
                    string[] parts = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                    if (parts.Length >= 4)
                    {
                        List<int> faceIdx = new List<int>();
                        for (int i = 1; i < parts.Length; i++)
                        {
                            string token = parts[i].Split('/')[0];
                            if (int.TryParse(token, NumberStyles.Integer, CultureInfo.InvariantCulture, out int vIdx))
                            {
                                int resolved = vIdx > 0 ? vIdx - 1 : verts.Count + vIdx;
                                if (resolved >= 0 && resolved < verts.Count)
                                {
                                    faceIdx.Add(resolved);
                                }
                            }
                        }
                        for (int t = 1; t < faceIdx.Count - 1; t++)
                        {
                            tris.Add((faceIdx[0], faceIdx[t], faceIdx[t + 1]));
                        }
                    }
                }
            }

            if (verts.Count == 0 || tris.Count == 0)
            {
                return CreateSphere(0.45);
            }

            double minX = double.MaxValue, minY = double.MaxValue, minZ = double.MaxValue;
            double maxX = double.MinValue, maxY = double.MinValue, maxZ = double.MinValue;
            foreach (Point3D p in verts)
            {
                if (p.X < minX) minX = p.X;
                if (p.Y < minY) minY = p.Y;
                if (p.Z < minZ) minZ = p.Z;
                if (p.X > maxX) maxX = p.X;
                if (p.Y > maxY) maxY = p.Y;
                if (p.Z > maxZ) maxZ = p.Z;
            }

            double cx = (minX + maxX) * 0.5;
            double cy = (minY + maxY) * 0.5;
            double cz = (minZ + maxZ) * 0.5;
            double span = Math.Max(0.001, Math.Max(maxX - minX, Math.Max(maxY - minY, maxZ - minZ)));
            double scale = 1.24 / span;

            MeshGeometry3D mesh = new MeshGeometry3D();
            foreach (var (ia, ib, ic) in tris)
            {
                Point3D a = new Point3D((verts[ia].X - cx) * scale, (verts[ia].Y - cy) * scale, (verts[ia].Z - cz) * scale);
                Point3D b = new Point3D((verts[ib].X - cx) * scale, (verts[ib].Y - cy) * scale, (verts[ib].Z - cz) * scale);
                Point3D c = new Point3D((verts[ic].X - cx) * scale, (verts[ic].Y - cy) * scale, (verts[ic].Z - cz) * scale);
                AddFlatTriangle(mesh, a, b, c);
            }

            mesh.Freeze();
            return mesh;
        }
    }
}
