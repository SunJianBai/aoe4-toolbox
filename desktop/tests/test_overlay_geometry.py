"""Saved-window placement, including legitimate negative multi-monitor coordinates."""
from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from overlay_geometry import reachable_geometry


class OverlayGeometryTests(unittest.TestCase):
    def setUp(self):self.primary=(0,0,1707,912)
    def test_visible_window_is_not_moved(self):
        rect=(214,88,424,453)
        self.assertEqual(reachable_geometry(rect,[self.primary],self.primary),rect)
    def test_missing_left_monitor_is_recovered(self):
        rect=reachable_geometry((-1545,46,424,453),[self.primary],self.primary)
        x,y,w,h=rect
        self.assertGreaterEqual(x,0);self.assertGreaterEqual(y,0)
        self.assertLessEqual(x+w,1707);self.assertLessEqual(y+h,912)
    def test_negative_coordinate_on_connected_monitor_is_preserved(self):
        rect=(-1545,46,424,453)
        self.assertEqual(reachable_geometry(rect,[self.primary,(-1920,0,1920,1080)],self.primary),rect)
    def test_tiny_visible_sliver_is_not_considered_reachable(self):
        rect=(1700,46,424,453)
        self.assertNotEqual(reachable_geometry(rect,[self.primary],self.primary),rect)
    def test_hidden_drag_bar_is_recovered(self):
        rect=(100,-200,424,453)
        self.assertNotEqual(reachable_geometry(rect,[self.primary],self.primary),rect)
    def test_oversized_window_fits_available_area(self):
        x,y,w,h=reachable_geometry((-5000,0,5000,3000),[self.primary],self.primary)
        self.assertLessEqual(w,1707);self.assertLessEqual(h,912)
        self.assertGreaterEqual(x,0);self.assertGreaterEqual(y,0)
    def test_recovery_prefers_main_windows_monitor(self):
        second=(1707,-400,1920,1040)
        x,y,w,h=reachable_geometry((-9000,0,400,500),[self.primary,second],second)
        self.assertGreaterEqual(x,second[0]);self.assertLessEqual(x+w,second[0]+second[2])
        self.assertGreaterEqual(y,second[1]);self.assertLessEqual(y+h,second[1]+second[3])
    def test_no_screens_leaves_geometry_unchanged(self):
        rect=(-1545,46,424,453)
        self.assertEqual(reachable_geometry(rect,[]),rect)


if __name__=='__main__':unittest.main()
